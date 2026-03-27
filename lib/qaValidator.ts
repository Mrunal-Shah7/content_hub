import { ContentType } from "@prisma/client";
import type { QAResult } from "@/types";
import { generateContent } from "@/lib/contentGenerator";
import { HAIKU } from "@/lib/modelRouter";
import { wordCountFromHtml } from "@/lib/wordCount";

const QA_SYSTEM = `You are a content quality auditor for SEO content. Analyze the provided content against the quality checklist and return ONLY a valid JSON object. No additional text, no markdown formatting, no code fences. Just the raw JSON object.`;

export type QAProfile = {
  mode: "full" | "social" | "meta" | "email" | "product";
  checkKeywordH1: boolean;
  checkKeywordFirst100: boolean;
  checkKeywordDensityInfo: boolean;
  checkStructure: boolean;
  checkOpening: boolean;
  checkWordCount: boolean;
  checkMetaTitle: boolean;
  checkMetaDescription: boolean;
  checkBanned: boolean;
  checkVague: boolean;
};

export function getQAProfile(contentType: ContentType): QAProfile {
  switch (contentType) {
    case ContentType.BLOG:
    case ContentType.WEBPAGE:
      return {
        mode: "full",
        checkKeywordH1: true,
        checkKeywordFirst100: true,
        checkKeywordDensityInfo: true,
        checkStructure: true,
        checkOpening: true,
        checkWordCount: true,
        checkMetaTitle: true,
        checkMetaDescription: true,
        checkBanned: true,
        checkVague: true,
      };
    case ContentType.LINKEDIN:
    case ContentType.INSTAGRAM:
    case ContentType.FACEBOOK:
    case ContentType.TWITTER:
    case ContentType.REDDIT:
      return {
        mode: "social",
        checkKeywordH1: false,
        checkKeywordFirst100: true,
        checkKeywordDensityInfo: true,
        checkStructure: false,
        checkOpening: true,
        checkWordCount: true,
        checkMetaTitle: false,
        checkMetaDescription: false,
        checkBanned: true,
        checkVague: true,
      };
    case ContentType.META:
      return {
        mode: "meta",
        checkKeywordH1: false,
        checkKeywordFirst100: false,
        checkKeywordDensityInfo: false,
        checkStructure: false,
        checkOpening: false,
        checkWordCount: false,
        checkMetaTitle: true,
        checkMetaDescription: true,
        checkBanned: true,
        checkVague: false,
      };
    case ContentType.EMAIL:
      return {
        mode: "email",
        checkKeywordH1: false,
        checkKeywordFirst100: true,
        checkKeywordDensityInfo: true,
        checkStructure: false,
        checkOpening: true,
        checkWordCount: true,
        checkMetaTitle: false,
        checkMetaDescription: false,
        checkBanned: true,
        checkVague: true,
      };
    case ContentType.PRODUCT:
      return {
        mode: "product",
        checkKeywordH1: false,
        checkKeywordFirst100: true,
        checkKeywordDensityInfo: true,
        checkStructure: false,
        checkOpening: false,
        checkWordCount: true,
        checkMetaTitle: false,
        checkMetaDescription: false,
        checkBanned: true,
        checkVague: true,
      };
    default:
      return getQAProfile(ContentType.BLOG);
  }
}

export function computeServerOverallPass(
  qa: QAResult,
  profile: QAProfile,
  hasKeyword: boolean,
  hasWordTarget: boolean,
): boolean {
  if (profile.checkBanned && qa.banned_words_found.length > 0) return false;
  if (profile.checkOpening && !qa.opening_check) return false;
  if (profile.checkStructure && !qa.structure_check) return false;
  if (profile.checkKeywordH1 && hasKeyword && !qa.keyword_in_h1) return false;
  if (profile.checkWordCount && hasWordTarget && !qa.word_count_check) return false;
  return true;
}

function stripJsonFences(text: string): string {
  let s = text.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "");
    const close = s.lastIndexOf("```");
    if (close !== -1) s = s.slice(0, close);
  }
  return s.trim();
}

function defaultQAResult(message: string): QAResult {
  return {
    word_count: 0,
    word_count_check: false,
    keyword_in_h1: false,
    keyword_in_first_100: false,
    keyword_density: 0,
    meta_title: null,
    meta_title_length: 0,
    meta_title_check: false,
    meta_description: null,
    meta_description_length: 0,
    meta_description_check: false,
    banned_words_found: [],
    banned_word_sentences: [],
    vague_claims: [],
    opening_check: false,
    structure_check: false,
    overall_pass: false,
    priority_fixes: ["QA could not complete — please re-run QA"],
    notes: message,
  };
}

function parseQAResponse(raw: string): QAResult {
  const cleaned = stripJsonFences(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Failed to parse QA results");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Failed to parse QA results");
  }
  const o = parsed as Record<string, unknown>;
  const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
  const num = (v: unknown, d: number) => (typeof v === "number" && !Number.isNaN(v) ? v : d);
  const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
  const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

  return {
    word_count: num(o.word_count, 0),
    word_count_check: bool(o.word_count_check, false),
    keyword_in_h1: bool(o.keyword_in_h1, false),
    keyword_in_first_100: bool(o.keyword_in_first_100, false),
    keyword_density: num(o.keyword_density, 0),
    meta_title: str(o.meta_title),
    meta_title_length: num(o.meta_title_length, 0),
    meta_title_check: bool(o.meta_title_check, false),
    meta_description: str(o.meta_description),
    meta_description_length: num(o.meta_description_length, 0),
    meta_description_check: bool(o.meta_description_check, false),
    banned_words_found: strArr(o.banned_words_found),
    banned_word_sentences: strArr(o.banned_word_sentences),
    vague_claims: strArr(o.vague_claims),
    opening_check: bool(o.opening_check, false),
    structure_check: bool(o.structure_check, false),
    overall_pass: bool(o.overall_pass, false),
    priority_fixes: strArr(o.priority_fixes),
    notes: typeof o.notes === "string" ? o.notes : "",
  };
}

function buildSkipInstructions(profile: QAProfile): string {
  const skips: string[] = [];
  if (!profile.checkKeywordH1) skips.push("keyword_in_h1 / H1 keyword — set keyword_in_h1 to true and ignore for scoring");
  if (!profile.checkKeywordFirst100) skips.push("keyword in first 100 words — still return fields but do not use for pass/fail");
  if (!profile.checkStructure) skips.push("structure (H1, 3+ H2s, CTA) — set structure_check to true and note N/A in notes");
  if (!profile.checkOpening) skips.push("opening check — set opening_check to true and note N/A");
  if (!profile.checkWordCount) skips.push("word count vs target — set word_count_check to true and word_count to 0 if N/A");
  if (!profile.checkMetaTitle) skips.push("meta title length — set meta_title_check to true, use null meta fields if N/A");
  if (!profile.checkMetaDescription) skips.push("meta description length — set meta_description_check to true if N/A");
  if (!profile.checkVague) skips.push("vague claims — return empty vague_claims");
  return skips.length ? `SKIP / N/A for this content type (still include all JSON keys; use sensible defaults for skipped checks):\n- ${skips.join("\n- ")}` : "Run all checks.";
}

const BANNED_LIST = `delve, leverage, game-changer, unleash, robust, seamless, revolutionise, transformative, holistic, paradigm shift, synergy, cutting-edge, groundbreaking, "it is worth noting", "in today's fast-paced world", "in today's digital landscape", "best-in-class", "world-class", "state-of-the-art"`;

export type RunQACheckParams = {
  contentHtml: string;
  primaryKeyword?: string | null;
  wordCountTarget?: number | null;
  contentType: ContentType;
  metaTitle?: string | null;
  metaDescription?: string | null;
  clientId: string;
  userId: string;
  contentPieceId?: string | null;
};

export type QACheckOutcome = {
  qa: QAResult;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costEstimate: number;
    model: string;
  };
};

export async function runQACheck(params: RunQACheckParams): Promise<QACheckOutcome> {
  const profile = getQAProfile(params.contentType);
  const pk = params.primaryKeyword?.trim() || "";
  const wcTarget = params.wordCountTarget ?? null;
  const html = params.contentHtml.length > 120_000 ? params.contentHtml.slice(0, 120_000) + "\n<!-- truncated -->" : params.contentHtml;
  const serverWordCount = wordCountFromHtml(params.contentHtml);

  const userMessage = `QA check this content.

Brief:
- Primary keyword: "${pk || "Not provided"}"
- Target word count: ${wcTarget ?? "Not specified"}
- Content type: ${params.contentType}

Meta title: ${params.metaTitle ?? "Not provided"}
Meta description: ${params.metaDescription ?? "Not provided"}

${buildSkipInstructions(profile)}

Banned words (content fails automated QA if ANY appear — always check and list):
${BANNED_LIST}

Quality checks (respect skips above — for skipped items return neutral values as instructed):
1. Word count — within 15% of target (if target given and applicable)
2. Keyword in H1 (if applicable)
3. Keyword in first 100 words
4. Keyword density (% of total words)
5. Meta title length 50-60 characters (if applicable)
6. Meta description length 150-160 characters (if applicable)
7. Banned words — list words and full sentences
8. Vague claims — without numbers/studies/examples
9. Opening — should NOT be a definition or "In today's..."
10. Structure — H1, at least 3 H2s, and a CTA (if applicable)

Return this exact JSON structure (all keys required):
{
  "word_count": <number>,
  "word_count_check": <boolean>,
  "keyword_in_h1": <boolean>,
  "keyword_in_first_100": <boolean>,
  "keyword_density": <number>,
  "meta_title": <string or null>,
  "meta_title_length": <number>,
  "meta_title_check": <boolean>,
  "meta_description": <string or null>,
  "meta_description_length": <number>,
  "meta_description_check": <boolean>,
  "banned_words_found": [],
  "banned_word_sentences": [],
  "vague_claims": [],
  "opening_check": <boolean>,
  "structure_check": <boolean>,
  "overall_pass": <boolean>,
  "priority_fixes": [],
  "notes": ""
}

Content to analyze:
${html}`;

  try {
    const out = await generateContent({
      systemPrompt: QA_SYSTEM,
      userPrompt: userMessage,
      model: HAIKU,
      maxTokens: 2048,
      clientId: params.clientId,
      userId: params.userId,
      contentPieceId: params.contentPieceId ?? undefined,
      purpose: "qa_check",
    });

    let qa: QAResult;
    try {
      qa = parseQAResponse(out.content);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to parse QA results";
      qa = defaultQAResult(msg);
    }

    // Always treat server-computed word count as the source of truth (aligns with editor better than model guesses).
    qa.word_count = serverWordCount;
    if (profile.checkWordCount && wcTarget != null && wcTarget > 0) {
      const lo = Math.floor(wcTarget * 0.85);
      const hi = Math.ceil(wcTarget * 1.15);
      qa.word_count_check = serverWordCount >= lo && serverWordCount <= hi;
    }

    const serverPass = computeServerOverallPass(
      qa,
      profile,
      Boolean(pk),
      wcTarget != null && wcTarget > 0,
    );
    qa = { ...qa, overall_pass: serverPass };

    return {
      qa,
      usage: {
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        totalTokens: out.totalTokens,
        costEstimate: out.costEstimate,
        model: out.model,
      },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`QA check failed: ${msg}`);
  }
}

/** When QA API throws, still persist a failed QA record on the piece. */
export function qaFailureResult(errorMessage: string): QAResult {
  return defaultQAResult(errorMessage);
}
