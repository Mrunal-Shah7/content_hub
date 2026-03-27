import { ContentType, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateBlogTwoStep, generateContent, generationPurposeForType } from "@/lib/contentGenerator";
import { extractEmailParts, extractMetaFromContent, parseMetaBatchJson, toMetaBatchHtml } from "@/lib/metaParse";
import type { ContentBrief } from "@/types";
import { tokenSummaryFromGenerationUsage } from "@/lib/generationQa";
import { persistGeneratedDraft } from "@/lib/contentVersion";
import { regenerateContentBodySchema } from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";
import { processClaudeOutput } from "@/lib/contentProcessor";
import { assemblePrompt } from "@/lib/promptAssembler";
import {
  buildDefaultBlogPlanningUserPrompt,
  DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT,
} from "@/lib/blogPlanningPrompt";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };
type RegenerateBody = z.infer<typeof regenerateContentBodySchema>;

function mergeFormFieldValues(data: RegenerateBody): Record<string, unknown> {
  const fv: Record<string, unknown> = { ...(data.formFieldValues ?? {}) };
  if (data.primaryKeyword != null) fv.primary_keyword = data.primaryKeyword;
  if (data.lsiKeywords != null) fv.lsi_keywords = data.lsiKeywords;
  if (data.paaQuestions != null) fv.paa_questions = data.paaQuestions;
  if (data.wordCountTarget != null) fv.word_count_target = data.wordCountTarget;
  return fv;
}

export async function POST(request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = regenerateContentBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const formFieldValues = mergeFormFieldValues(data);

  const wordCount =
    (data.wordCountTarget ??
      piece.wordCountTarget ??
      (typeof formFieldValues.word_count_target === "number"
        ? formFieldValues.word_count_target
        : Number(formFieldValues.word_count_target))) ||
    0;

  const contentType = data.contentType ?? piece.type;
  const blogSubtype = data.blogSubtype !== undefined ? data.blogSubtype : piece.blogSubtype;
  const pageType = data.pageType !== undefined ? data.pageType : piece.pageType;

  const pageSectionsFromPiece =
    data.pageSections ??
    (Array.isArray(piece.pageSections) ? (piece.pageSections as string[]) : null);

  const brief: ContentBrief = {
    clientId: clientId.data,
    contentType,
    blogSubtype: blogSubtype ?? null,
    pageType: pageType ?? null,
    pageSections: pageSectionsFromPiece,
    templateId: data.templateId ?? piece.templateId ?? null,
    clientTemplateId: data.clientTemplateId ?? piece.clientTemplateId ?? null,
    formFieldValues,
    wordCountTarget: data.wordCountTarget ?? piece.wordCountTarget ?? undefined,
  };

  const mustAssemble =
    auth.role === "WRITER" ||
    (!data.systemPrompt?.trim() && !data.userPrompt?.trim());
  const assembled = mustAssemble ? await assemblePrompt(brief) : null;

  const systemPromptFinal = assembled?.systemPrompt ?? data.systemPrompt?.trim() ?? "";
  const userPromptFinal = assembled?.userPrompt ?? data.userPrompt?.trim() ?? "";
  const modelFinal = assembled?.model ?? data.model?.trim() ?? "";
  if (!systemPromptFinal || !userPromptFinal || !modelFinal) {
    return NextResponse.json({ error: "Could not resolve prompts or model for regeneration." }, { status: 400 });
  }

  const preGen: Prisma.ContentPieceUpdateInput = {
    status: "GENERATING",
    formFieldValues: formFieldValues as Prisma.InputJsonValue,
  };
  if (data.title) preGen.title = data.title;
  if (data.pageSections !== undefined) {
    preGen.pageSections = data.pageSections as Prisma.InputJsonValue;
  }
  if (data.primaryKeyword !== undefined) preGen.primaryKeyword = data.primaryKeyword;
  if (data.lsiKeywords !== undefined) preGen.lsiKeywords = data.lsiKeywords ?? [];
  if (data.paaQuestions !== undefined) preGen.paaQuestions = data.paaQuestions ?? [];
  if (data.wordCountTarget !== undefined) preGen.wordCountTarget = data.wordCountTarget;
  if (data.templateId !== undefined) {
    preGen.template = data.templateId ? { connect: { id: data.templateId } } : { disconnect: true };
  }
  if (data.clientTemplateId !== undefined) {
    preGen.clientTemplate = data.clientTemplateId
      ? { connect: { id: data.clientTemplateId } }
      : { disconnect: true };
  }

  await prisma.contentPiece.update({
    where: { id: piece.id },
    data: preGen,
  });

  const purpose = generationPurposeForType(contentType);
  const twoStep = contentType === ContentType.BLOG && wordCount >= 2000;
  const useStream = Boolean(data.streamProgress && twoStep);

  if (useStream) {
    const encoder = new TextEncoder();
    const pieceId = piece.id;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (obj: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        };
        try {
          send({ phase: "planning", label: "Haiku is planning structure, angles, and sections…" });
          const planSys =
            assembled?.blogPlanningSystemPrompt ??
            data.blogPlanningSystemPrompt ??
            DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT;
          const planUser =
            assembled?.blogPlanningUserPrompt ??
            data.blogPlanningUserPrompt ??
            buildDefaultBlogPlanningUserPrompt({
              blogSubtype: blogSubtype ?? null,
              formFieldValues,
              wordCountTarget: data.wordCountTarget ?? piece.wordCountTarget ?? undefined,
            });
          const out = await generateBlogTwoStep({
            brief,
            assembledSystemPrompt: systemPromptFinal,
            assembledUserPrompt: userPromptFinal,
            planningSystemPrompt: planSys,
            planningUserPrompt: planUser,
            maxTokensStep1: Math.min(2048, data.maxTokens),
            maxTokensStep2: data.maxTokens,
            clientId: clientId.data,
            userId: auth.userId,
            contentPieceId: pieceId,
            hooks: {
              onAfterPlanning: async () => {
                send({
                  phase: "plan_complete",
                  label: "Outline ready — switching to Sonnet for the full draft.",
                });
                send({ phase: "writing", label: "Sonnet is drafting your article…" });
              },
            },
          });
          const processed = await processClaudeOutput(out.content);
          await persistGeneratedDraft(prisma, {
            pieceId,
            contentHtml: processed.contentHtml,
            contentJson: JSON.parse(JSON.stringify(processed.contentJson)) as Prisma.InputJsonValue,
            metaTitle: processed.metaTitle,
            metaDescription: processed.metaDescription,
            systemPromptUsed: systemPromptFinal,
            promptUsed: out.finalUserPrompt,
            modelUsed: out.totalUsage.model,
            maxTokens: data.maxTokens,
            userId: auth.userId,
            changeNote: "Regeneration",
          });
          const updated = await prisma.contentPiece.findUnique({ where: { id: pieceId } });
          send({
            phase: "done",
            contentPiece: updated,
            tokenUsage: tokenSummaryFromGenerationUsage(out.totalUsage),
            qa: null,
          });
          controller.close();
        } catch (e) {
          await prisma.contentPiece.update({
            where: { id: pieceId },
            data: { status: "DRAFT" },
          });
          send({ phase: "error", message: e instanceof Error ? e.message : "Regeneration failed" });
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    let finalUserPrompt = userPromptFinal;
    let resultContent: string;
    let tokenUsage: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      costEstimate: number;
      model: string;
    };

    if (twoStep) {
      const planSys =
        assembled?.blogPlanningSystemPrompt ??
        data.blogPlanningSystemPrompt ??
        DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT;
      const planUser =
        assembled?.blogPlanningUserPrompt ??
        data.blogPlanningUserPrompt ??
        buildDefaultBlogPlanningUserPrompt({
          blogSubtype: blogSubtype ?? null,
          formFieldValues,
          wordCountTarget: data.wordCountTarget ?? piece.wordCountTarget ?? undefined,
        });
      const out = await generateBlogTwoStep({
        brief,
        assembledSystemPrompt: systemPromptFinal,
        assembledUserPrompt: userPromptFinal,
        planningSystemPrompt: planSys,
        planningUserPrompt: planUser,
        maxTokensStep1: Math.min(2048, data.maxTokens),
        maxTokensStep2: data.maxTokens,
        clientId: clientId.data,
        userId: auth.userId,
        contentPieceId: piece.id,
      });
      resultContent = out.content;
      finalUserPrompt = out.finalUserPrompt;
      tokenUsage = out.totalUsage;
    } else {
      const out = await generateContent({
        systemPrompt: systemPromptFinal,
        userPrompt: userPromptFinal,
        model: modelFinal,
        maxTokens: data.maxTokens,
        clientId: clientId.data,
        userId: auth.userId,
        contentPieceId: piece.id,
        purpose,
      });
      resultContent = out.content;
      tokenUsage = {
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        totalTokens: out.totalTokens,
        costEstimate: out.costEstimate,
        model: out.model,
      };
    }

    let main: string;
    let metaTitle: string | undefined;
    let metaDescription: string | undefined;
    let contentJson: Prisma.InputJsonValue | undefined;
    if (contentType === ContentType.META) {
      const rows = parseMetaBatchJson(resultContent);
      if (rows && rows.length) {
        main = toMetaBatchHtml(rows);
        contentJson = rows as unknown as Prisma.InputJsonValue;
        metaTitle = rows[0]?.meta_title;
        metaDescription = rows[0]?.meta_description;
      } else {
        const parsed = extractMetaFromContent(resultContent);
        main = parsed.main;
        metaTitle = parsed.metaTitle;
        metaDescription = parsed.metaDescription;
      }
    } else if (contentType === ContentType.EMAIL) {
      const parsed = extractEmailParts(resultContent);
      const processed = await processClaudeOutput(parsed.body || resultContent);
      main = processed.contentHtml;
      contentJson = JSON.parse(JSON.stringify(processed.contentJson)) as Prisma.InputJsonValue;
      metaTitle = processed.metaTitle ?? parsed.subject ?? undefined;
      metaDescription = processed.metaDescription ?? parsed.preview ?? undefined;
    } else {
      const processed = await processClaudeOutput(resultContent);
      main = processed.contentHtml;
      contentJson = JSON.parse(JSON.stringify(processed.contentJson)) as Prisma.InputJsonValue;
      metaTitle = processed.metaTitle ?? undefined;
      metaDescription = processed.metaDescription ?? undefined;
    }

    await persistGeneratedDraft(prisma, {
      pieceId: piece.id,
      contentHtml: main,
      contentJson: contentJson ?? undefined,
      metaTitle,
      metaDescription,
      systemPromptUsed: systemPromptFinal,
      promptUsed: finalUserPrompt,
      modelUsed: tokenUsage.model,
      maxTokens: data.maxTokens,
      userId: auth.userId,
      changeNote: "Regeneration",
    });

    const updated = await prisma.contentPiece.findUnique({ where: { id: piece.id } });

    return NextResponse.json({
      contentPiece: updated,
      tokenUsage: tokenSummaryFromGenerationUsage(tokenUsage),
      qa: null,
    });
  } catch (e) {
    await prisma.contentPiece.update({
      where: { id: piece.id },
      data: { status: "DRAFT" },
    });
    const msg = e instanceof Error ? e.message : "Regeneration failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
