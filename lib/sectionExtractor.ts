import Anthropic from "@anthropic-ai/sdk";
import { HAIKU } from "@/lib/modelRouter";

export type ExtractedSection = {
  /** Identifier displayed to the user, e.g. "opening", "closing", or a heading text. */
  sectionIdentifier: string;
  /** Full HTML for the target section. */
  targetSectionHtml: string;
  /** Heading text before this section (or null). */
  contextBefore: string | null;
  /** Heading text after this section (or null). */
  contextAfter: string | null;
  /** Start/end offsets in the full HTML string (end is exclusive). */
  start: number;
  end: number;
  /** Headings list used for targeting. */
  headings: string[];
};

type HeadingMatch = {
  level: number;
  start: number;
  end: number;
  text: string;
};

function stripTags(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ");
}

function normalizeHeadingText(s: string): string {
  return s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function parseHeadings(html: string): HeadingMatch[] {
  const re = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  const out: HeadingMatch[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const level = Number(m[1]);
    const start = m.index;
    const end = m.index + m[0].length;
    const text = normalizeHeadingText(stripTags(m[2] ?? ""));
    out.push({ level, start, end, text });
  }
  return out;
}

function buildSections(html: string): Array<{ identifier: string; start: number; end: number; before: string | null; after: string | null }> {
  const heads = parseHeadings(html);
  const sections: Array<{ identifier: string; start: number; end: number; before: string | null; after: string | null }> = [];

  if (heads.length === 0) {
    sections.push({ identifier: "full", start: 0, end: html.length, before: null, after: null });
    return sections;
  }

  // Opening: everything before first heading.
  if (heads[0].start > 0) {
    sections.push({
      identifier: "opening",
      start: 0,
      end: heads[0].start,
      before: null,
      after: heads[0].text || null,
    });
  }

  for (let i = 0; i < heads.length; i++) {
    const h = heads[i];
    // End at next heading of same-or-higher level.
    let end = html.length;
    for (let j = i + 1; j < heads.length; j++) {
      if (heads[j].level <= h.level) {
        end = heads[j].start;
        break;
      }
    }
    const before = i > 0 ? heads[i - 1].text || null : null;
    // after = next section heading at same-or-higher boundary
    let after: string | null = null;
    for (let j = i + 1; j < heads.length; j++) {
      if (heads[j].level <= h.level) {
        after = heads[j].text || null;
        break;
      }
    }
    sections.push({
      identifier: h.text || `H${h.level}`,
      start: h.start,
      end,
      before,
      after,
    });
  }

  // Closing (convenience alias): last section.
  const last = sections[sections.length - 1];
  if (last && last.end === html.length) {
    // keep as-is; locator can return "closing" which maps to last.
  }

  return sections;
}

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

export async function extractTargetSection(contentHtml: string, changeRequest: string): Promise<ExtractedSection | null> {
  const html = contentHtml ?? "";
  const sections = buildSections(html);
  if (!sections.length) return null;

  const headingsOnly = sections
    .filter((s) => s.identifier !== "full")
    .map((s) => s.identifier)
    .filter(Boolean);

  // If there are no headings (or only "opening"/etc), keep it simple.
  if (headingsOnly.length === 0) {
    const s = sections[0]!;
    return {
      sectionIdentifier: s.identifier,
      targetSectionHtml: html.slice(s.start, s.end),
      contextBefore: s.before,
      contextAfter: s.after,
      start: s.start,
      end: s.end,
      headings: [],
    };
  }

  const SYSTEM = `You identify which section of a document a change request targets.

Return ONLY one of:
- an exact heading text from the provided list
- "opening" for the content before the first heading
- "closing" for the last section

Return nothing else.`;

  const user = `Change request: "${changeRequest}"

Document sections (headings only):
${headingsOnly.map((h, i) => `${i}. ${h}`).join("\n")}

Which section does the change request target? Return ONLY the heading text (or "opening"/"closing").`;

  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: 64,
      system: SYSTEM,
      messages: [{ role: "user", content: user }],
    });
    const pickedRaw = extractText(response);
    const picked = normalizeHeadingText(pickedRaw.replace(/^["']|["']$/g, ""));
    if (!picked) return null;

    let chosen =
      picked.toLowerCase() === "opening"
        ? sections.find((s) => s.identifier === "opening") ?? null
        : picked.toLowerCase() === "closing"
          ? sections[sections.length - 1] ?? null
          : sections.find((s) => s.identifier === picked) ?? null;

    // Fuzzy fallback: contains match.
    if (!chosen && picked.toLowerCase() !== "opening" && picked.toLowerCase() !== "closing") {
      const p = picked.toLowerCase();
      chosen =
        sections.find((s) => s.identifier.toLowerCase() === p) ??
        sections.find((s) => s.identifier.toLowerCase().includes(p)) ??
        null;
    }

    if (!chosen) return null;
    return {
      sectionIdentifier: chosen.identifier,
      targetSectionHtml: html.slice(chosen.start, chosen.end),
      contextBefore: chosen.before,
      contextAfter: chosen.after,
      start: chosen.start,
      end: chosen.end,
      headings: headingsOnly,
    };
  } catch {
    return null;
  }
}

export function applySectionReplacement(fullHtml: string, extraction: Pick<ExtractedSection, "start" | "end">, editedSectionHtml: string): string {
  const before = fullHtml.slice(0, extraction.start);
  const after = fullHtml.slice(extraction.end);
  return `${before}${editedSectionHtml.trim()}${after}`;
}

