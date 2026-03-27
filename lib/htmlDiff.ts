function normalizeText(s: string): string {
  return s
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

type Block = {
  html: string;
  text: string;
  key: string;
};

function extractTopLevelBlocks(html: string): Block[] {
  if (typeof document === "undefined") {
    // Server-side fallback: treat whole document as one block.
    const t = normalizeText(html.replace(/<[^>]+>/g, " "));
    return [{ html, text: t, key: t.slice(0, 200) }];
  }
  const root = document.createElement("div");
  root.innerHTML = html || "";

  const blocks: Block[] = [];
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const raw = node.textContent ?? "";
      const text = normalizeText(raw);
      if (!text) continue;
      blocks.push({ html: raw, text, key: text.slice(0, 200) });
      continue;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const text = normalizeText(el.textContent ?? "");
      // Keep even “empty-ish” blocks if they contain media/table/etc.
      const key = text || `${el.tagName.toLowerCase()}:${el.outerHTML.length}`;
      blocks.push({ html: el.outerHTML, text, key: key.slice(0, 200) });
    }
  }
  return blocks;
}

function wrapTextNodesWithMark(root: HTMLElement, color: string) {
  const walk = (node: Node) => {
    // Don't double-wrap.
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName.toLowerCase() === "mark") return;
    }
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent ?? "";
        if (!text.trim()) continue;
        const mark = document.createElement("mark");
        mark.setAttribute("data-color", color);
        mark.textContent = text;
        child.parentNode?.replaceChild(mark, child);
      } else {
        walk(child);
      }
    }
  };
  walk(root);
}

/**
 * Editor-safe highlight for AI edits.
 * Wraps only the *text* inside changed blocks with TipTap Highlight-compatible `<mark data-color="...">`.
 *
 * Note: This runs in the browser (requires `document`).
 */
export function highlightChangedBlocksForEditor(
  prevHtml: string,
  nextHtml: string,
  opts: { color?: string } = {},
): { highlightedHtml: string; changedCount: number } {
  if (typeof document === "undefined") {
    return { highlightedHtml: nextHtml, changedCount: 0 };
  }
  const color = opts.color ?? "#FEF08A"; // soft amber

  const prev = extractTopLevelBlocks(prevHtml);
  const prevKeys = new Set(prev.map((b) => b.key).filter(Boolean));

  const root = document.createElement("div");
  root.innerHTML = nextHtml || "";

  let changedCount = 0;
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const raw = node.textContent ?? "";
      const text = normalizeText(raw);
      if (!text) continue;
      const key = text.slice(0, 200);
      if (key && !prevKeys.has(key)) {
        changedCount += 1;
        const mark = document.createElement("mark");
        mark.setAttribute("data-color", color);
        mark.textContent = raw;
        node.parentNode?.replaceChild(mark, node);
      }
      continue;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const text = normalizeText(el.textContent ?? "");
      const key = (text || `${el.tagName.toLowerCase()}:${el.outerHTML.length}`).slice(0, 200);
      if (key && !prevKeys.has(key)) {
        changedCount += 1;
        // Highlight within this block, but keep block-level structure valid.
        wrapTextNodesWithMark(el, color);
      }
    }
  }

  return { highlightedHtml: root.innerHTML, changedCount };
}

/**
 * Best-effort highlight for version previews.
 * Marks blocks in `nextHtml` that do not exist verbatim in `prevHtml`.
 *
 * This is intentionally conservative to avoid breaking TipTap/HTML structure.
 */
export function highlightChangedBlocks(prevHtml: string, nextHtml: string): { highlightedHtml: string; changedCount: number } {
  const prev = extractTopLevelBlocks(prevHtml);
  const next = extractTopLevelBlocks(nextHtml);

  const prevKeys = new Set(prev.map((b) => b.key).filter(Boolean));
  let changedCount = 0;

  const out = next
    .map((b) => {
      const isChanged = b.key && !prevKeys.has(b.key);
      if (!isChanged) return b.html;
      changedCount += 1;
      return `<div data-diff=\"changed\" class=\"rounded-lg border border-amber-200 bg-amber-50/60 px-2 py-1\">${b.html}</div>`;
    })
    .join("");

  return { highlightedHtml: out, changedCount };
}

