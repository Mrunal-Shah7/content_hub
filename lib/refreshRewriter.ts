import { SONNET } from "@/lib/modelRouter";
import { generateContent } from "@/lib/contentGenerator";
import type { GapAnalysisResult, RewriteResult } from "@/types";

function extractTag(text: string, tag: string): string | null {
  const re = new RegExp(`\\[${tag}\\]:\\s*(.+?)(?:\\r?\\n|$)`, "i");
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

function removeTagLine(text: string, tag: string): string {
  const re = new RegExp(`\\[${tag}\\]:\\s*.+?(?:\\r?\\n|$)`, "gi");
  return text.replace(re, "");
}

export async function runTargetedRewrite(params: {
  contentPieceId: string;
  clientId: string;
  userId: string;
  existingContent: string;
  gapAnalysis: GapAnalysisResult;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
}): Promise<RewriteResult> {
  const out = await generateContent({
    systemPrompt: params.systemPrompt,
    userPrompt: params.userPrompt,
    model: SONNET,
    maxTokens: params.maxTokens,
    clientId: params.clientId,
    userId: params.userId,
    contentPieceId: params.contentPieceId,
    purpose: "refresh_rewrite",
  });

  const refreshSummary = extractTag(out.content, "REFRESH_SUMMARY") ?? "Content refreshed with targeted updates.";
  const metaTitle = extractTag(out.content, "META_TITLE");
  const metaDescription = extractTag(out.content, "META_DESCRIPTION");
  const withoutMarkers = removeTagLine(removeTagLine(removeTagLine(removeTagLine(out.content, "REFRESH_SUMMARY"), "META_TITLE"), "META_DESCRIPTION"), "LABEL").trim();

  return {
    content: withoutMarkers,
    refreshSummary,
    metaTitle,
    metaDescription,
    inputTokens: out.inputTokens,
    outputTokens: out.outputTokens,
    totalTokens: out.totalTokens,
    costEstimate: out.costEstimate,
  };
}
