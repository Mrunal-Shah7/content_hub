import type { ContentType } from "@prisma/client";
import type { QAProfile } from "@/lib/qaValidator";
import type { QAResult } from "@/types";

export const QA_FIX_SYSTEM = `You are an expert SEO editor. The user will give you HTML content and a structured QA failure report.

Your job:
- Revise the HTML so every listed issue is addressed: remove banned phrasing, strengthen openings, fix heading structure and CTAs where required, align keyword usage, adjust length toward the target, and tighten vague claims with specifics where you can without inventing false data.
- Preserve the piece's intent, voice, and factual claims. Do not add fabricated statistics or study citations; prefer concrete, defensible wording.
- Output ONLY the revised HTML fragment suitable for a rich-text editor: use tags such as p, h1, h2, h3, ul, ol, li, strong, em, a, blockquote. Do not output a full HTML document with html/head/body unless the input is already that shape.
- Do not wrap your answer in markdown code fences.
- If meta title/description lines are requested at the end, append them exactly in this form on their own lines after the HTML:
[META_TITLE]: <50-60 chars when possible>
[META_DESCRIPTION]: <150-160 chars when possible>`;

function bulletList(items: string[]): string {
  return items.map((s) => `- ${s}`).join("\n");
}

/**
 * Builds the user message for Claude to fix content from a failed QA result.
 * Only includes issue categories that apply to this content type (profile).
 */
export function buildQAFixUserPrompt(params: {
  qa: QAResult;
  profile: QAProfile;
  contentType: ContentType;
  primaryKeyword: string | null;
  wordCountTarget: number | null;
  metaTitle: string | null;
  metaDescription: string | null;
  contentHtml: string;
}): string {
  const { qa, profile, contentType, wordCountTarget } = params;
  const pk = params.primaryKeyword?.trim() || "";
  const blocks: string[] = [];

  blocks.push(`## Content type\n${contentType}`);
  if (pk) blocks.push(`## Primary keyword\n"${pk}"`);
  if (wordCountTarget != null && wordCountTarget > 0) {
    blocks.push(`## Word count target\n${wordCountTarget} words (stay within about ±15% unless impossible without harming the brief).`);
  }

  blocks.push("## QA report — fix ALL of the following that apply to this content type");

  if (qa.priority_fixes.length > 0) {
    blocks.push(
      `### Priority fixes (tackle first)\n${qa.priority_fixes.map((f, i) => `${i + 1}. ${f}`).join("\n")}`,
    );
  }

  if (profile.checkWordCount && wordCountTarget != null && wordCountTarget > 0 && !qa.word_count_check) {
    blocks.push(
      `### Word count\nCurrent reported count from QA: ${qa.word_count}. Target: ${wordCountTarget}. Adjust length to fall within ~15% of target.`,
    );
  }

  if (profile.checkKeywordH1 && pk && !qa.keyword_in_h1) {
    blocks.push(`### Keyword in H1\nEnsure the primary keyword appears naturally in the single main H1.`);
  }

  if (profile.checkKeywordFirst100 && pk && !qa.keyword_in_first_100) {
    blocks.push(`### Keyword in first ~100 words\nWork "${pk}" into the opening section naturally (first ~100 words of body text).`);
  }

  if (profile.checkKeywordDensityInfo && pk) {
    blocks.push(
      `### Keyword density (guidance)\nReported density: ${qa.keyword_density}%. Keep usage natural; avoid stuffing while staying relevant.`,
    );
  }

  if (profile.checkMetaTitle && !qa.meta_title_check) {
    blocks.push(
      `### Meta title length\nCurrent: ${qa.meta_title_length} characters. Target 50–60. Current value: ${qa.meta_title ?? params.metaTitle ?? "(none)"}`,
    );
  }

  if (profile.checkMetaDescription && !qa.meta_description_check) {
    blocks.push(
      `### Meta description length\nCurrent: ${qa.meta_description_length} characters. Target 150–160. Current value: ${qa.meta_description ?? params.metaDescription ?? "(none)"}`,
    );
  }

  if (profile.checkBanned && qa.banned_words_found.length > 0) {
    blocks.push(
      `### Banned / cliché wording\nRemove or replace these terms and phrases entirely:\n${bulletList(qa.banned_words_found)}`,
    );
    if (qa.banned_word_sentences.length > 0) {
      blocks.push(`#### Sentences flagged (rewrite these)\n${bulletList(qa.banned_word_sentences)}`);
    }
  }

  if (profile.checkVague && qa.vague_claims.length > 0) {
    blocks.push(`### Vague or unsupported claims\nTighten or qualify these (do not invent data):\n${bulletList(qa.vague_claims)}`);
  }

  if (profile.checkOpening && !qa.opening_check) {
    blocks.push(
      `### Opening\nDo not open with a dictionary-style definition or "In today's…" / similar filler. Start with a stronger hook.`,
    );
  }

  if (profile.checkStructure && !qa.structure_check) {
    blocks.push(
      `### Structure\nEnsure a clear H1, at least three H2 sections where appropriate for long-form content, and an explicit call-to-action.`,
    );
  }

  if (qa.notes?.trim()) {
    blocks.push(`### Additional auditor notes\n${qa.notes.trim()}`);
  }

  const needMetaLines = profile.checkMetaTitle || profile.checkMetaDescription;
  if (needMetaLines) {
    blocks.push(
      `## After the HTML\nAppend two lines at the very end (after all HTML):\n[META_TITLE]: ...\n[META_DESCRIPTION]: ...\nUse the revised meta lengths requested above.`,
    );
  }

  blocks.push(`## Current HTML to revise\n${params.contentHtml}`);

  return blocks.join("\n\n");
}
