/**
 * Apply a targeted HTML section replacement from Claude's edit response.
 * Returns { html: new full document } or { error: string, editedSectionHtml } for manual fallback.
 */
export function applySectionEdit(
  fullHtml: string,
  sectionEdited: string,
  editedContentHtml: string,
): { html: string } | { error: string; editedSectionHtml: string } {
  const trimmed = sectionEdited.trim();
  const lower = trimmed.toLowerCase();

  // Opening paragraph: content before first h2
  if (lower.includes("opening") || lower === "introduction" || lower.startsWith("intro")) {
    return replaceBeforeFirstH2(fullHtml, editedContentHtml);
  }

  // Conclusion
  if (lower.includes("conclusion") || lower.includes("closing")) {
    return replaceFromLastH2ToEnd(fullHtml, editedContentHtml);
  }

  // H2: Title or H2 Title
  const h2Match = trimmed.match(/^H2\s*:\s*(.+)$/i) ?? trimmed.match(/^H2\s+(.+)$/i);
  if (h2Match) {
    const title = h2Match[1].trim();
    return replaceH2Section(fullHtml, title, editedContentHtml);
  }

  // Try to find H2 by visible text in sectionEdited
  if (trimmed.length > 0 && !trimmed.includes("<")) {
    const byText = replaceH2Section(fullHtml, trimmed.replace(/^H2:\s*/i, "").trim(), editedContentHtml);
    if (!("error" in byText)) return byText;
  }

  return { error: "Could not locate section in HTML", editedSectionHtml: editedContentHtml };
}

function replaceBeforeFirstH2(html: string, newOpening: string): { html: string } | { error: string; editedSectionHtml: string } {
  const re = /<h2\b[^>]*>/i;
  const m = html.search(re);
  if (m < 0) {
    return { html: newOpening.trim() };
  }
  if (m === 0) {
    return { error: "No content before first H2", editedSectionHtml: newOpening };
  }
  return { html: newOpening.trim() + html.slice(m) };
}

function replaceFromLastH2ToEnd(html: string, newTail: string): { html: string } | { error: string; editedSectionHtml: string } {
  const re = /<h2\b[^>]*>/gi;
  let last = -1;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    last = match.index;
  }
  if (last < 0) {
    return { html: newTail.trim() };
  }
  return { html: html.slice(0, last) + newTail.trim() };
}

function replaceH2Section(
  html: string,
  headingText: string,
  replacementBlock: string,
): { html: string } | { error: string; editedSectionHtml: string } {
  const escaped = headingText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const h2Open = new RegExp(`<h2[^>]*>\\s*${escaped}[^<]*</h2>`, "i");
  const idx = html.search(h2Open);
  if (idx < 0) {
    // Loose match: first h2 containing text
    const loose = new RegExp(`<h2[^>]*>[^<]*${escaped}[^<]*</h2>`, "i");
    const idx2 = html.search(loose);
    if (idx2 < 0) {
      return { error: "H2 not found", editedSectionHtml: replacementBlock };
    }
    return spliceFromH2(html, idx2, replacementBlock);
  }
  return spliceFromH2(html, idx, replacementBlock);
}

function spliceFromH2(html: string, h2Start: number, replacementBlock: string): { html: string } {
  const rest = html.slice(h2Start);
  const nextH2 = rest.search(/<h2\b[^>]*>/i);
  let end: number;
  if (nextH2 > 0) {
    end = h2Start + nextH2;
  } else {
    end = html.length;
  }
  const newHtml = html.slice(0, h2Start) + replacementBlock.trim() + html.slice(end);
  return { html: newHtml };
}
