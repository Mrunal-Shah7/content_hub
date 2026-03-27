/** Shape returned by Zod's `.flatten()` on failed parse. */
export type ZodFlattenedPayload = {
  formErrors: string[];
  fieldErrors: Record<string, string[] | undefined>;
};

export type ApiValidationIssue = {
  path: (string | number)[];
  message: string;
};

const FIELD_LABELS: Record<string, string> = {
  name: "Client name",
  websiteUrl: "Website URL",
  competitorUrls: "Competitor URLs",
  industry: "Industry",
  targetAudience: "Target audience",
  contentRules: "Content rules",
  scrapeUrls: "URLs to scrape for brand voice",
};

function prettyFieldBase(key: string): string {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function labelForFlattenKey(key: string): string {
  const dotIdx = key.indexOf(".");
  if (dotIdx === -1) return prettyFieldBase(key);
  const base = key.slice(0, dotIdx);
  const rest = key.slice(dotIdx + 1);
  const indexMatch = /^(\d+)$/.exec(rest);
  if (indexMatch) {
    return `${prettyFieldBase(base)} (row ${Number(indexMatch[1]) + 1})`;
  }
  return `${prettyFieldBase(base)} (${rest})`;
}

/** Prefer this when the API sends `issues` (includes array row indices; Zod v4 flatten drops depth). */
export function formatZodIssuesForUser(issues: readonly ApiValidationIssue[]): string {
  if (!issues.length) return "";
  const lines: string[] = [];
  for (const { path, message } of issues) {
    const label = labelFromIssuePath(path);
    lines.push(label ? `${label}: ${message}` : message);
  }
  return lines.join("\n");
}

function labelFromIssuePath(path: readonly (string | number)[]): string {
  if (!path.length) return "";
  const head = String(path[0]);
  const base = prettyFieldBase(head);
  if (path.length === 1) return base;
  for (let i = 1; i < path.length; i++) {
    const seg = path[i];
    if (typeof seg === "number" && Number.isFinite(seg)) {
      return `${base} (row ${seg + 1})`;
    }
    if (typeof seg === "string" && /^\d+$/.test(seg)) {
      return `${base} (row ${Number(seg) + 1})`;
    }
  }
  return `${base} (${path
    .slice(1)
    .map(String)
    .join(" › ")})`;
}

/** Fallback when only `details` from `.flatten()` is available (e.g. older clients). */
export function formatZodFlattenForUser(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const { formErrors = [], fieldErrors = {} } = details as Partial<ZodFlattenedPayload>;
  const lines: string[] = [];
  for (const e of formErrors) {
    if (e) lines.push(e);
  }
  for (const [pathKey, msgs] of Object.entries(fieldErrors)) {
    if (!msgs?.length) continue;
    const label = labelForFlattenKey(pathKey);
    for (const msg of msgs) {
      if (msg) lines.push(`${label}: ${msg}`);
    }
  }
  return lines.join("\n");
}
