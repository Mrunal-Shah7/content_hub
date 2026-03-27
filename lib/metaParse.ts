/** Strips trailing [META_TITLE]: / [META_DESCRIPTION]: lines from model output and returns parsed meta. */
export function extractMetaFromContent(text: string): {
  main: string;
  metaTitle?: string;
  metaDescription?: string;
} {
  const metaTitleRe = /\[META_TITLE\]:\s*(.+?)(?:\r?\n|$)/i;
  const metaDescRe = /\[META_DESCRIPTION\]:\s*(.+?)(?:\r?\n|$)/i;
  let metaTitle: string | undefined;
  let metaDescription: string | undefined;
  const mt = text.match(metaTitleRe);
  const md = text.match(metaDescRe);
  if (mt) metaTitle = mt[1].trim();
  if (md) metaDescription = md[1].trim();

  let main = text;
  if (mt || md) {
    main = text.replace(metaTitleRe, "").replace(metaDescRe, "").replace(/\n{3,}/g, "\n\n").trim();
  }

  return { main, metaTitle, metaDescription };
}

export function parseMetaBatchJson(raw: string): Array<{ url: string; meta_title: string; meta_description: string }> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        url: String(r.url ?? ""),
        meta_title: String(r.meta_title ?? ""),
        meta_description: String(r.meta_description ?? ""),
      };
    });
  } catch {
    return null;
  }
}

export function toMetaBatchHtml(rows: Array<{ url: string; meta_title: string; meta_description: string }>): string {
  const head = "<table><thead><tr><th>URL</th><th>Meta Title</th><th>Chars</th><th>Meta Description</th><th>Chars</th></tr></thead><tbody>";
  const body = rows
    .map(
      (r) =>
        `<tr><td>${r.url}</td><td>${r.meta_title}</td><td>${r.meta_title.length}</td><td>${r.meta_description}</td><td>${r.meta_description.length}</td></tr>`,
    )
    .join("");
  return `${head}${body}</tbody></table><pre>${JSON.stringify(rows, null, 2)}</pre>`;
}

export function extractEmailParts(text: string): { subject: string | null; preview: string | null; body: string } {
  const lines = text.split(/\r?\n/);
  let subject: string | null = null;
  let preview: string | null = null;
  const bodyLines: string[] = [];
  for (const line of lines) {
    if (!subject && /^subject(?:\s*line)?\s*:/i.test(line)) {
      subject = line.replace(/^subject(?:\s*line)?\s*:/i, "").trim();
      continue;
    }
    if (!preview && /^preview(?:\s*text)?\s*:/i.test(line)) {
      preview = line.replace(/^preview(?:\s*text)?\s*:/i, "").trim();
      continue;
    }
    bodyLines.push(line);
  }
  return { subject, preview, body: bodyLines.join("\n").trim() };
}
