import { marked } from "marked";
import { generateJSON } from "@tiptap/html";
import { serverTiptapExtensions } from "@/lib/tiptapExtensions";

export interface ProcessedContent {
  contentJson: object;
  contentHtml: string;
  metaTitle: string | null;
  metaDescription: string | null;
  cleanMarkdown: string;
}

type ExtractedMarkers = {
  metaTitle: string | null;
  metaDescription: string | null;
  refreshSummary: string | null;
  label: string | null;
  clean: string;
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function extractAndStripMarkers(raw: string): ExtractedMarkers {
  const lines = raw.split(/\r?\n/);
  let metaTitle: string | null = null;
  let metaDescription: string | null = null;
  let refreshSummary: string | null = null;
  let label: string | null = null;

  const keep: string[] = [];
  for (const line of lines) {
    const mt = line.match(/^\s*\[META_TITLE\]:\s*(.+)\s*$/i);
    if (mt) {
      metaTitle = mt[1].trim() || metaTitle;
      continue;
    }
    const md = line.match(/^\s*\[META_DESCRIPTION\]:\s*(.+)\s*$/i);
    if (md) {
      metaDescription = md[1].trim() || metaDescription;
      continue;
    }
    const rs = line.match(/^\s*\[REFRESH_SUMMARY\]:\s*(.+)\s*$/i);
    if (rs) {
      refreshSummary = rs[1].trim() || refreshSummary;
      continue;
    }
    const lb = line.match(/^\s*\[LABEL\]:\s*(.+)\s*$/i);
    if (lb) {
      label = lb[1].trim() || label;
      continue;
    }
    keep.push(line);
  }

  const clean = keep.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
  return { metaTitle, metaDescription, refreshSummary, label, clean };
}

function stripUnrequestedSectionDividers(markdown: string): string {
  // Remove common Markdown horizontal-rule separators so generated content does not render visual divider lines.
  return markdown.replace(/^[ \t]{0,3}(?:-{3,}|\*{3,}|_{3,})[ \t]*$/gm, "");
}

function stripHorizontalRuleHtml(html: string): string {
  return html.replace(/<hr\b[^>]*\/?>/gi, "");
}

function fallbackProcessed(raw: string, extracted: Pick<ExtractedMarkers, "metaTitle" | "metaDescription" | "clean">): ProcessedContent {
  const text = (extracted.clean || raw || "").trim();
  const html = `<p>${escapeHtml(text)}</p>`;
  const contentJson = {
    type: "doc",
    content: text
      ? [
          {
            type: "paragraph",
            content: [{ type: "text", text }],
          },
        ]
      : [],
  };
  return {
    contentJson,
    contentHtml: html,
    metaTitle: extracted.metaTitle,
    metaDescription: extracted.metaDescription,
    cleanMarkdown: extracted.clean,
  };
}

/**
 * Post-process Claude output for storage & TipTap editing:
 * markers/meta extraction → markdown→HTML → HTML→ProseMirror JSON.
 */
export async function processClaudeOutput(rawOutput: string): Promise<ProcessedContent> {
  const extracted = extractAndStripMarkers(rawOutput ?? "");

  // Configure marked for GFM tables, but preserve single-newline behavior.
  marked.setOptions({
    gfm: true,
    breaks: false,
  });

  try {
    const cleanMarkdown = stripUnrequestedSectionDividers(extracted.clean.trim())
      .replace(/\n{3,}$/g, "\n\n")
      .trimEnd();
    const html = marked.parse(cleanMarkdown) as string;
    const safeHtmlRaw = html?.trim().length ? html : "<p></p>";
    const safeHtml = stripHorizontalRuleHtml(safeHtmlRaw).trim() || "<p></p>";
    const json = generateJSON(safeHtml, serverTiptapExtensions) as object;

    // Optional logging hook: refresh markers stripped (kept out of editor).
    if (extracted.refreshSummary || extracted.label) {
      console.info("processClaudeOutput: stripped markers", {
        refreshSummary: extracted.refreshSummary,
        label: extracted.label,
      });
    }

    return {
      contentJson: json,
      contentHtml: safeHtml,
      metaTitle: extracted.metaTitle,
      metaDescription: extracted.metaDescription,
      cleanMarkdown,
    };
  } catch (e) {
    console.error("processClaudeOutput: failed to process output", e);
    return fallbackProcessed(rawOutput ?? "", extracted);
  }
}

