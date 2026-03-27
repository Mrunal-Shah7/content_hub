import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateContent, generationPurposeForType } from "@/lib/contentGenerator";
import { persistGeneratedDraft } from "@/lib/contentVersion";
import { extractMetaFromContent } from "@/lib/metaParse";
import { buildCombinedTokenUsage, tokenSummaryFromGenerationUsage } from "@/lib/generationQa";
import { generateBatchBodySchema } from "@/lib/validations/socialBatch";
import { uuidParamSchema } from "@/lib/validations/client";
import type { ContentBrief } from "@/types";
import { assemblePrompt } from "@/lib/promptAssembler";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = generateBatchBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  const brief: ContentBrief = {
    clientId: idParsed.data,
    contentType: data.contentType,
    blogSubtype: null,
    pageType: null,
    templateId: data.templateId ?? null,
    clientTemplateId: data.clientTemplateId ?? null,
    formFieldValues: data.formFieldValues,
  };

  const mustAssemble =
    auth.role === "WRITER" ||
    (!data.systemPrompt?.trim() && !data.userPrompt?.trim());
  const assembled = mustAssemble ? await assemblePrompt(brief) : null;

  const systemPromptFinal = assembled?.systemPrompt ?? data.systemPrompt?.trim() ?? "";
  const baseUserPrompt = assembled?.userPrompt ?? data.userPrompt?.trim() ?? "";
  const modelFinal = assembled?.model ?? data.model?.trim() ?? "";
  if (!systemPromptFinal || !baseUserPrompt || !modelFinal) {
    return NextResponse.json({ error: "Could not resolve prompts or model for batch generation." }, { status: 400 });
  }

  const output: Array<{
    contentPiece: Awaited<ReturnType<typeof prisma.contentPiece.update>>;
    tokenUsage: {
      generation: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costEstimate: number;
        model: string;
      };
      qa: {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costEstimate: number;
        model: string;
      };
      total: {
        totalTokens: number;
        totalCost: number;
      };
    };
    qaPassed: boolean;
  }> = [];

  let grandTotalTokens = 0;
  let grandTotalCost = 0;

  for (let i = 1; i <= data.count; i += 1) {
    const variationTitle = `${data.title} (Variation ${i})`;
    const variationPrompt = `${baseUserPrompt}\n\nGenerate variation ${i} of ${data.count}. Make this version distinct from other variations — use a different hook, angle, or structure while keeping the same core message.`;

    const piece = await prisma.contentPiece.create({
      data: {
        clientId: idParsed.data,
        assignedToId: auth.userId,
        title: variationTitle,
        type: data.contentType,
        status: "GENERATING",
        templateId: data.templateId ?? undefined,
        clientTemplateId: data.clientTemplateId ?? undefined,
        formFieldValues: data.formFieldValues as Prisma.InputJsonValue,
      },
    });

    try {
      const generated = await generateContent({
        systemPrompt: systemPromptFinal,
        userPrompt: variationPrompt,
        model: modelFinal,
        maxTokens: data.maxTokens,
        clientId: idParsed.data,
        userId: auth.userId,
        contentPieceId: piece.id,
        purpose: generationPurposeForType(data.contentType),
      });

      const { main, metaTitle, metaDescription } = extractMetaFromContent(generated.content);

      await persistGeneratedDraft(prisma, {
        pieceId: piece.id,
        contentHtml: main,
        metaTitle,
        metaDescription,
        systemPromptUsed: systemPromptFinal,
        promptUsed: variationPrompt,
        modelUsed: generated.model,
        maxTokens: data.maxTokens,
        userId: auth.userId,
        changeNote: `Batch generation (variation ${i}/${data.count})`,
      });

      const genSlice = tokenSummaryFromGenerationUsage(generated);
      const tokenUsage = buildCombinedTokenUsage(genSlice, null);
      grandTotalTokens += tokenUsage.total.totalTokens;
      grandTotalCost += tokenUsage.total.totalCost;
      output.push({
        contentPiece: await prisma.contentPiece.findUniqueOrThrow({ where: { id: piece.id } }),
        tokenUsage,
        qaPassed: true,
      });
    } catch (e) {
      await prisma.contentPiece.update({
        where: { id: piece.id },
        data: { status: "PLANNED" },
      });
      const msg = e instanceof Error ? e.message : "Batch generation failed";
      return NextResponse.json(
        {
          error: msg,
          contentPieces: output,
          totalTokenUsage: { totalTokens: grandTotalTokens, totalCost: grandTotalCost },
        },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({
    contentPieces: output,
    totalTokenUsage: {
      totalTokens: grandTotalTokens,
      totalCost: Math.round((grandTotalCost + Number.EPSILON) * 10000) / 10000,
    },
  });
}
