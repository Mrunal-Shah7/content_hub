import { ContentType, MemoryCategory } from "@prisma/client";
import type { BlogSubtype } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { RelevantMemory } from "@/types";

export function formatMemoryForPrompt(memory: RelevantMemory): string {
  const claims = memory.claimsToAvoid.map((c) => c.trim()).filter(Boolean);
  const prefs = memory.preferences.map((p) => p.trim()).filter(Boolean);
  const topics = memory.topicsCovered.map((t) => t.trim()).filter(Boolean);

  const lines: string[] = [];
  if (claims.length) lines.push(`AVOID REPEATING THESE CLAIMS: ${claims.slice(0, 10).join(" | ")}`);
  if (prefs.length) lines.push(`FOLLOW THESE PREFERENCES: ${prefs.slice(0, 10).join(" | ")}`);
  if (topics.length) lines.push(`DIFFERENT ANGLE FROM: ${topics.slice(0, 10).join(" | ")}`);

  // If no memory exists, return an empty string so prompt assembler can omit it.
  return lines.length ? `CLIENT MEMORY:\n${lines.join("\n")}` : "";
}

/**
 * Simple relevance filter for client memory (no embeddings).
 */
export async function getRelevantMemory(
  clientId: string,
  contentType: ContentType,
  _blogSubtype?: BlogSubtype | null,
  _primaryKeyword?: string | null,
): Promise<RelevantMemory> {
  const [claimsRows, prefRows, topicRows] = await Promise.all([
    prisma.clientMemory.findMany({
      where: { clientId, category: MemoryCategory.CLAIMS_AND_STATS, isActive: true },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { content: true },
    }),
    prisma.clientMemory.findMany({
      where: { clientId, category: MemoryCategory.CONTENT_PREFERENCES, isActive: true },
      orderBy: { createdAt: "desc" },
      select: { content: true },
    }),
    prisma.clientMemory.findMany({
      where: {
        clientId,
        category: MemoryCategory.TOPICS_COVERED,
        isActive: true,
        OR: [{ contentPieceId: null }, { contentPiece: { type: contentType } }],
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { content: true },
    }),
  ]);

  return {
    claimsToAvoid: claimsRows.map((r) => r.content),
    preferences: prefRows.map((r) => r.content),
    topicsCovered: topicRows.map((r) => r.content),
  };
}
