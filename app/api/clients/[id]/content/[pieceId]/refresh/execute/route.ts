import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createContentVersionRecord } from "@/lib/contentVersion";
import { finalizePieceWithQA, tokenSummaryFromGenerationUsage } from "@/lib/generationQa";
import { refreshExecuteBodySchema } from "@/lib/validations/refresh";
import { uuidParamSchema } from "@/lib/validations/client";
import { runTargetedRewrite } from "@/lib/refreshRewriter";
import { processClaudeOutput } from "@/lib/contentProcessor";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = refreshExecuteBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rewritten = await runTargetedRewrite({
    contentPieceId: piece.id,
    clientId: clientId.data,
    userId: auth.userId,
    existingContent: piece.contentHtml ?? "",
    gapAnalysis: parsed.data.gapAnalysis,
    systemPrompt: parsed.data.systemPrompt,
    userPrompt: parsed.data.userPrompt,
    maxTokens: parsed.data.maxTokens,
  });

  const processed = await processClaudeOutput(rewritten.content);
  const jsonValue = JSON.parse(JSON.stringify(processed.contentJson)) as Prisma.InputJsonValue;
  const htmlValue = processed.contentHtml;
  const metaTitle = rewritten.metaTitle ?? processed.metaTitle;
  const metaDescription = rewritten.metaDescription ?? processed.metaDescription;

  await prisma.$transaction(async (tx) => {
    await createContentVersionRecord(tx, {
      contentPieceId: piece.id,
      contentJson: jsonValue,
      contentHtml: htmlValue,
      promptUsed: parsed.data.userPrompt,
      editedBy: auth.userId,
      changeNote: `Content refresh — ${rewritten.refreshSummary}`,
    });
    await tx.contentPiece.update({
      where: { id: piece.id },
      data: {
        contentHtml: htmlValue,
        contentJson: jsonValue,
        metaTitle,
        metaDescription,
        isRefresh: true,
        modelUsed: "claude-sonnet-4-6",
        promptUsed: parsed.data.userPrompt,
        maxTokensSent: parsed.data.maxTokens,
        status: "DRAFT",
      },
    });
  });

  const { piece: updated, qa, tokenUsage } = await finalizePieceWithQA({
    pieceId: piece.id,
    contentHtml: htmlValue,
    metaTitle,
    metaDescription,
    primaryKeyword: piece.primaryKeyword,
    wordCountTarget: parsed.data.gapAnalysis.new_word_count_target,
    contentType: piece.type,
    clientId: clientId.data,
    userId: auth.userId,
    generationUsage: tokenSummaryFromGenerationUsage({
      inputTokens: rewritten.inputTokens,
      outputTokens: rewritten.outputTokens,
      totalTokens: rewritten.totalTokens,
      costEstimate: rewritten.costEstimate,
      model: "claude-sonnet-4-6",
    }),
  });

  return NextResponse.json({
    contentPiece: updated,
    refreshSummary: rewritten.refreshSummary,
    tokenUsage: {
      rewrite: {
        inputTokens: rewritten.inputTokens,
        outputTokens: rewritten.outputTokens,
        totalTokens: rewritten.totalTokens,
        costEstimate: rewritten.costEstimate,
      },
      qa: tokenUsage.qa,
      total: tokenUsage.total,
    },
    qaPassed: qa.overall_pass,
    qaNotes: qa,
  });
}
