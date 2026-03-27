export function plainTextFromHtmlLike(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWords(text: string): number {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  return parts.length;
}

export function slugifyHandle(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return base || "account";
}

export function splitTwitterThread(text: string): string[] {
  const byDivider = text
    .split(/\n-{3,}\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (byDivider.length > 1) return byDivider;
  const byLabel = text
    .split(/\n(?=Tweet\s+\d+\/\d+:?)/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return byLabel.length > 1 ? byLabel : [text.trim()];
}
