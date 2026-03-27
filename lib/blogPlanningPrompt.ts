import type { BlogSubtype } from "@prisma/client";

export const DEFAULT_BLOG_PLANNING_SYSTEM_PROMPT =
  "You are an SEO content strategist. Create a detailed content plan.";

function subtypeLabel(sub: BlogSubtype | null | undefined): string {
  if (!sub) return "general";
  return String(sub).replace(/_/g, " ").toLowerCase();
}

/** User message sent to Haiku in the two-step blog flow (editable in the UI). */
export function buildDefaultBlogPlanningUserPrompt(params: {
  blogSubtype: BlogSubtype | null | undefined;
  formFieldValues: Record<string, unknown>;
  wordCountTarget?: number;
}): string {
  const fv = params.formFieldValues ?? {};
  const pk =
    (typeof fv.primary_keyword === "string" && fv.primary_keyword) ||
    (typeof fv.primaryKeyword === "string" && fv.primaryKeyword) ||
    "";
  const wc =
    (params.wordCountTarget ??
      (typeof fv.word_count_target === "number" ? fv.word_count_target : Number(fv.word_count_target))) ||
    2000;
  const intent = (typeof fv.intent === "string" && fv.intent) || "INFORMATIONAL";

  return `Plan a ${wc}-word ${subtypeLabel(params.blogSubtype ?? null)} blog on "${pk}". Intent: ${intent}. Output: angle, opening hook, section plan with examples for each section, keyword placement map, PAA integration plan, weak points to avoid.`;
}
