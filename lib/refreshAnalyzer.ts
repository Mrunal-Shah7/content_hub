import { HAIKU } from "@/lib/modelRouter";
import { generateContent } from "@/lib/contentGenerator";
import type { GapAnalysisResult } from "@/types";

function stripFences(text: string): string {
  let s = text.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "");
    const i = s.lastIndexOf("```");
    if (i !== -1) s = s.slice(0, i);
  }
  return s.trim();
}

export async function runGapAnalysis(params: {
  contentPieceId: string;
  clientId: string;
  userId: string;
  existingContent: string;
  primaryKeyword?: string;
  competitorNotes?: string;
}): Promise<GapAnalysisResult & { tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number; costEstimate: number; model: string } }> {
  const systemPrompt =
    "You are an SEO content auditor specializing in content refresh analysis. Analyze the provided content and identify what needs updating to improve its search performance. Return ONLY a valid JSON object with no additional text, no markdown formatting, no code fences.";
  const userPrompt = `Analyze this existing published content and identify what needs to be refreshed.

Primary keyword: "${params.primaryKeyword ?? ""}"
${params.competitorNotes ? `Competitor insights / notes from the writer: ${params.competitorNotes}` : ""}

Evaluate the content for:
1. Outdated information, statistics, or claims that need updating
2. Missing sections that competitors likely cover
3. Thin sections that need more depth
4. Structural issues (H-tag hierarchy, formatting, flow)
5. Keyword optimization gaps
6. Missing calls to action
7. Content that can be removed (irrelevant or redundant)

Return this exact JSON structure:
{
  "content_issues": ["list of specific problems found"],
  "recommended_additions": ["sections or topics to add"],
  "recommended_removals": ["sections to remove or significantly shorten"],
  "new_word_count_target": 1200,
  "refresh_angle": "one sentence describing the recommended refresh approach",
  "effort_level": "light | moderate | heavy",
  "outdated_stats": ["specific stats or claims that need fresh data"],
  "missing_keywords": ["related keywords not adequately covered"],
  "structural_issues": ["formatting or organization problems"],
  "summary": "2-3 sentence summary of the overall refresh needed"
}

Existing content to analyze:
${params.existingContent}`;

  const out = await generateContent({
    systemPrompt,
    userPrompt,
    model: HAIKU,
    maxTokens: 2048,
    clientId: params.clientId,
    userId: params.userId,
    contentPieceId: params.contentPieceId,
    purpose: "refresh_analysis",
  });

  const parsed = JSON.parse(stripFences(out.content)) as GapAnalysisResult;
  return {
    ...parsed,
    tokenUsage: {
      inputTokens: out.inputTokens,
      outputTokens: out.outputTokens,
      totalTokens: out.totalTokens,
      costEstimate: out.costEstimate,
      model: out.model,
    },
  };
}
