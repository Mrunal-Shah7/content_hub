import { prisma } from "@/lib/db";

const RATES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-sonnet-4-6": { input: 3.0, output: 15.0 },
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const r = RATES_PER_MTOK[model] ?? RATES_PER_MTOK["claude-haiku-4-5-20251001"];
  return (inputTokens / 1_000_000) * r.input + (outputTokens / 1_000_000) * r.output;
}

export type LogTokenUsageParams = {
  clientId: string;
  contentPieceId?: string | null;
  userId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  maxTokensSent: number;
  purpose: string;
};

export async function logTokenUsage(params: LogTokenUsageParams) {
  const totalTokens = params.inputTokens + params.outputTokens;
  const costEstimate = estimateCostUsd(params.model, params.inputTokens, params.outputTokens);

  return prisma.tokenUsageLog.create({
    data: {
      clientId: params.clientId,
      contentPieceId: params.contentPieceId ?? undefined,
      userId: params.userId,
      model: params.model,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      totalTokens,
      maxTokensSent: params.maxTokensSent,
      costEstimate,
      purpose: params.purpose,
    },
  });
}
