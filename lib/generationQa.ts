import { ContentStatus, ContentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { qaFailureResult, runQACheck } from "@/lib/qaValidator";
import type { QAResult } from "@/types";

/** After a manual or automated QA run, move status when QA gates review. */
export function deriveStatusAfterQA(current: ContentStatus, qaPassed: boolean): ContentStatus {
  if (qaPassed && current === "DRAFT") return "IN_REVIEW";
  if (!qaPassed && current === "IN_REVIEW") return "DRAFT";
  return current;
}

export async function saveQAResultToPiece(pieceId: string, qa: QAResult, currentStatus: ContentStatus) {
  const status = deriveStatusAfterQA(currentStatus, qa.overall_pass);
  return prisma.contentPiece.update({
    where: { id: pieceId },
    data: {
      qaNotes: qa as unknown as Prisma.InputJsonValue,
      qaPassed: qa.overall_pass,
      status,
    },
  });
}

export type GenerationTokenSlice = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  model: string;
};

export function buildCombinedTokenUsage(generation: GenerationTokenSlice, qa: GenerationTokenSlice | null) {
  const q = qa ?? {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    costEstimate: 0,
    model: "claude-haiku-4-5-20251001",
  };
  return {
    generation,
    qa: q,
    total: {
      totalTokens: generation.totalTokens + q.totalTokens,
      totalCost: generation.costEstimate + q.costEstimate,
    },
  };
}

/** Map blog two-step aggregate usage into generation slice for the API. */
export function tokenSummaryFromGenerationUsage(u: {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  model: string;
}): GenerationTokenSlice {
  return {
    inputTokens: u.inputTokens,
    outputTokens: u.outputTokens,
    totalTokens: u.totalTokens,
    costEstimate: u.costEstimate,
    model: u.model,
  };
}

export async function finalizePieceWithQA(params: {
  pieceId: string;
  contentHtml: string;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  wordCountTarget: number | null | undefined;
  contentType: ContentType;
  clientId: string;
  userId: string;
  generationUsage: GenerationTokenSlice;
}): Promise<{ piece: Awaited<ReturnType<typeof prisma.contentPiece.update>>; qa: QAResult; tokenUsage: ReturnType<typeof buildCombinedTokenUsage> }> {
  let qa: QAResult;
  let qaUsage: GenerationTokenSlice | null = null;

  try {
    const out = await runQACheck({
      contentHtml: params.contentHtml,
      primaryKeyword: params.primaryKeyword,
      wordCountTarget: params.wordCountTarget,
      contentType: params.contentType,
      metaTitle: params.metaTitle,
      metaDescription: params.metaDescription,
      clientId: params.clientId,
      userId: params.userId,
      contentPieceId: params.pieceId,
    });
    qa = out.qa;
    qaUsage = out.usage;
  } catch {
    qa = { ...qaFailureResult("QA check failed — API or network error"), overall_pass: false };
  }

  const piece = await saveQAResultToPiece(params.pieceId, qa, "DRAFT");

  return {
    piece,
    qa,
    tokenUsage: buildCombinedTokenUsage(params.generationUsage, qaUsage),
  };
}
