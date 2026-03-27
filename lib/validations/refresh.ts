import { z } from "zod";

const gapAnalysisSchema = z.object({
  content_issues: z.array(z.string()),
  recommended_additions: z.array(z.string()),
  recommended_removals: z.array(z.string()),
  new_word_count_target: z.number().int().min(100),
  refresh_angle: z.string(),
  effort_level: z.enum(["light", "moderate", "heavy"]),
  outdated_stats: z.array(z.string()),
  missing_keywords: z.array(z.string()),
  structural_issues: z.array(z.string()),
  summary: z.string(),
});

export const refreshAnalyzeBodySchema = z.object({
  competitorNotes: z.string().optional(),
});

export const refreshPreviewPromptBodySchema = z.object({
  gapAnalysis: gapAnalysisSchema,
  templateId: z.string().uuid().optional().nullable(),
  clientTemplateId: z.string().uuid().optional().nullable(),
});

export const refreshExecuteBodySchema = z.object({
  gapAnalysis: gapAnalysisSchema,
  systemPrompt: z.string().min(1),
  userPrompt: z.string().min(1),
  maxTokens: z.number().int().min(1).max(200_000),
});

export const flagRefreshBodySchema = z.object({
  flag: z.boolean(),
  publishedUrl: z.string().optional().nullable(),
});

export type GapAnalysisSchema = z.infer<typeof gapAnalysisSchema>;
