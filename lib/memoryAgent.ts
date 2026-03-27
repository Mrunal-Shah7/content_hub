import Anthropic from "@anthropic-ai/sdk";
import { MemoryCategory, MemorySource } from "@prisma/client";
import { prisma } from "@/lib/db";
import { estimateCostUsd, logTokenUsage } from "@/lib/tokenTracker";
import { HAIKU } from "@/lib/modelRouter";
import type { MemoryAgentResult } from "@/types";

function getAnthropic(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not configured");
  return new Anthropic({ apiKey: key });
}

function extractText(response: Anthropic.Messages.Message): string {
  const parts: string[] = [];
  for (const b of response.content ?? []) {
    if (b.type === "text" && "text" in b) parts.push(b.text);
  }
  return parts.join("\n").trim();
}

function normalizeForDedupe(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 200);
}

function isNearDuplicate(newText: string, existing: string[]): boolean {
  const n = normalizeForDedupe(newText);
  if (!n) return true;
  for (const e of existing) {
    const en = normalizeForDedupe(e);
    if (n === en) return true;
    if (n.length > 20 && en.length > 20 && (n.includes(en) || en.includes(n))) return true;
  }
  return false;
}

type AgentJson = {
  claims_and_stats?: string[];
  topic_covered?: string;
  preferences_inferred?: string[];
  reasoning?: string;
};

export async function runMemoryAgent(params: {
  contentPieceId: string;
  clientId: string;
  userId: string;
}): Promise<MemoryAgentResult> {
  const piece = await prisma.contentPiece.findFirst({
    where: { id: params.contentPieceId, clientId: params.clientId },
  });
  if (!piece || !piece.contentHtml?.trim()) {
    return {
      claimsExtracted: [],
      topicRecorded: [],
      preferencesInferred: [],
      totalEntriesCreated: 0,
      tokenUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0, costEstimate: 0 },
    };
  }

  const changeRequests = await prisma.changeRequest.findMany({
    where: { contentPieceId: params.contentPieceId, status: "APPLIED" },
    orderBy: { createdAt: "asc" },
  });

  const additionalInstructions =
    piece.formFieldValues && typeof piece.formFieldValues === "object"
      ? typeof (piece.formFieldValues as Record<string, unknown>).additional_instructions === "string"
        ? String((piece.formFieldValues as Record<string, unknown>).additional_instructions).trim()
        : ""
      : "";

  const existing = await prisma.clientMemory.findMany({
    where: { clientId: params.clientId, isActive: true },
    select: { category: true, content: true },
  });
  const existingClaims = existing.filter((m) => m.category === MemoryCategory.CLAIMS_AND_STATS).map((m) => m.content);
  const existingPrefs = existing
    .filter((m) => m.category === MemoryCategory.CONTENT_PREFERENCES)
    .map((m) => m.content);
  const existingTopics = existing.filter((m) => m.category === MemoryCategory.TOPICS_COVERED).map((m) => m.content);

  const crLines = changeRequests.map(
    (cr, i) => `${i + 1}. "${cr.request}" → Section edited: ${cr.sectionEdited ?? "(unknown)"}`,
  );
  const crBlock =
    changeRequests.length === 0
      ? "No change requests were made — the writer approved the initial generation."
      : crLines.join("\n");

  const system = `You are a memory extraction agent for an SEO content automation system. Your job is to analyze approved content and the writer's edit history to extract two types of information:

1. CLAIMS AND STATS: Specific numbers, statistics, data points, case study results, and factual claims used in the content. These are stored so future content for this client avoids repeating the same data points.

2. CONTENT PREFERENCES: From the writer's change requests during editing, determine which requests indicate a lasting preference that should apply to ALL future content for this client (not just this piece).

Rules for preference inference:
- "Make the tone more formal" → YES, store as preference (applies to all future content)
- "Fix the typo in paragraph 3" → NO, do not store (one-time correction)
- "Add more statistics" → YES, store as preference (indicates the client wants data-rich content)
- "Remove the second paragraph" → NO, do not store (specific to this piece)
- "Don't use question-based openings" → YES, store as preference (style rule)
- "Change 'revenue' to 'turnover'" → MAYBE, store only if it reflects a vocabulary preference

Also extract the main topic/angle of this content piece to track what has been covered.

EXTRACTION LIMITS — FOLLOW THESE STRICTLY:
- claims_and_stats: AT MOST 5 entries. Only include highly specific, quantified claims (exact numbers, percentages, dollar amounts, named case studies). Exclude vague claims.
- topic_covered: EXACTLY 1 sentence. If uncertain, choose the best single-sentence topic/angle.
- preferences_inferred: AT MOST 3 entries. ONLY for clear, lasting preferences. Most edits are one-off — err on NOT storing.

Return ONLY a valid JSON object with no additional text:
{
  "claims_and_stats": ["Specific claim or stat extracted from the content"],
  "topic_covered": "One sentence describing the topic/angle of this content piece",
  "preferences_inferred": ["Lasting preference inferred from change requests — only include genuine lasting preferences, not one-time edits"],
  "reasoning": "Brief explanation of why you included or excluded certain change requests as preferences"
}`;

  const user = `APPROVED CONTENT:
Title: ${piece.title}
Type: ${piece.type} ${piece.blogSubtype ? "— " + piece.blogSubtype : ""}
Primary keyword: ${piece.primaryKeyword ?? ""}

ADDITIONAL INSTRUCTIONS PROVIDED BEFORE GENERATION:
${additionalInstructions || "None provided"}

(Evaluate these alongside the change requests. If any reflect lasting client preferences, include them in preferences_inferred. One-time constraints like a specific word count should NOT be stored.)

Content:
${piece.contentHtml}

WRITER'S CHANGE REQUESTS DURING EDITING (in chronological order):
${crBlock}

EXISTING CLIENT MEMORY (for context — avoid creating duplicate entries):
Claims already stored: ${existingClaims.map((c) => "- " + c).join("\n") || "None yet"}
Preferences already stored: ${existingPrefs.map((p) => "- " + p).join("\n") || "None yet"}
Topics already covered: ${existingTopics.map((t) => "- " + t).join("\n") || "None yet"}`;

  const client = getAnthropic();
  const response = await client.messages.create({
    model: HAIKU,
    max_tokens: 1400,
    system,
    messages: [{ role: "user", content: user }],
  });

  const text = extractText(response);
  const inputTokens = response.usage?.input_tokens ?? 0;
  const outputTokens = response.usage?.output_tokens ?? 0;
  const totalTokens = inputTokens + outputTokens;
  const costEstimate = estimateCostUsd(HAIKU, inputTokens, outputTokens);

  await logTokenUsage({
    clientId: params.clientId,
    contentPieceId: params.contentPieceId,
    userId: params.userId,
    model: HAIKU,
    inputTokens,
    outputTokens,
    maxTokensSent: 1400,
    purpose: "memory_agent",
  });

  let parsed: AgentJson;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text) as AgentJson;
  } catch {
    return {
      claimsExtracted: [],
      topicRecorded: [],
      preferencesInferred: [],
      totalEntriesCreated: 0,
      tokenUsage: { inputTokens, outputTokens, totalTokens, costEstimate },
    };
  }

  const claimsRaw = (Array.isArray(parsed.claims_and_stats) ? parsed.claims_and_stats : [])
    .map(String)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
  const prefsRaw = (Array.isArray(parsed.preferences_inferred) ? parsed.preferences_inferred : [])
    .map(String)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  const topicText = typeof parsed.topic_covered === "string" ? parsed.topic_covered.trim() : "";

  const claimsExtracted: { content: string; category: "CLAIMS_AND_STATS" }[] = [];
  const topicRecorded: { content: string; category: "TOPICS_COVERED" }[] = [];
  const preferencesInferred: { content: string; category: "CONTENT_PREFERENCES" }[] = [];

  let created = 0;

  for (const c of claimsRaw) {
    if (isNearDuplicate(c, existingClaims)) continue;
    await prisma.clientMemory.create({
      data: {
        clientId: params.clientId,
        contentPieceId: params.contentPieceId,
        category: MemoryCategory.CLAIMS_AND_STATS,
        content: c,
        source: MemorySource.AGENT_EXTRACTED,
      },
    });
    existingClaims.push(c);
    claimsExtracted.push({ content: c, category: "CLAIMS_AND_STATS" });
    created++;
  }

  if (topicText && !isNearDuplicate(topicText, existingTopics)) {
    await prisma.clientMemory.create({
      data: {
        clientId: params.clientId,
        contentPieceId: params.contentPieceId,
        category: MemoryCategory.TOPICS_COVERED,
        content: topicText,
        source: MemorySource.AGENT_EXTRACTED,
      },
    });
    topicRecorded.push({ content: topicText, category: "TOPICS_COVERED" });
    created++;
  }

  for (const p of prefsRaw) {
    if (isNearDuplicate(p, existingPrefs)) continue;
    await prisma.clientMemory.create({
      data: {
        clientId: params.clientId,
        contentPieceId: params.contentPieceId,
        category: MemoryCategory.CONTENT_PREFERENCES,
        content: p,
        source: MemorySource.AGENT_INFERRED,
      },
    });
    existingPrefs.push(p);
    preferencesInferred.push({ content: p, category: "CONTENT_PREFERENCES" });
    created++;
  }

  return {
    claimsExtracted,
    topicRecorded,
    preferencesInferred,
    totalEntriesCreated: created,
    tokenUsage: { inputTokens, outputTokens, totalTokens, costEstimate },
  };
}
