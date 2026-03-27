import { KeywordIntent, KeywordPriority } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { importKeywordCsvSchema } from "@/lib/validations/keyword";

type RouteContext = { params: Promise<{ id: string }> };

const INTENT_SET = new Set<KeywordIntent>([
  "INFORMATIONAL",
  "COMMERCIAL",
  "TRANSACTIONAL",
  "NAVIGATIONAL",
]);
const PRIORITY_SET = new Set<KeywordPriority>(["HIGH", "MEDIUM", "LOW"]);

function normalizeHeader(v: string) {
  return v.trim().toLowerCase().replace(/\s+/g, "_");
}

function resolveField(header: string):
  | "keyword"
  | "monthlyVolume"
  | "difficulty"
  | "intent"
  | "cluster"
  | "priority"
  | null {
  const h = normalizeHeader(header).replace(/_/g, "");
  if (h === "keyword") return "keyword";
  if (h === "monthlyvolume" || h === "volume") return "monthlyVolume";
  if (h === "difficulty" || h === "kd") return "difficulty";
  if (h === "intent") return "intent";
  if (h === "cluster" || h === "topiccluster" || h === "group") return "cluster";
  if (h === "priority") return "priority";
  return null;
}

function splitCsvRow(line: string) {
  return line.split(",").map((cell) => cell.trim());
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const clientIdParsed = uuidParamSchema.safeParse(id);
  if (!clientIdParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }
  const clientId = clientIdParsed.data;

  const auth = await requireClientAccess(undefined, clientId);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = importKeywordCsvSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const lines = parsed.data.csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return NextResponse.json({ created: 0, skipped: 0, errors: ["CSV must include headers and at least one row"] });
  }

  const rawHeaders = splitCsvRow(lines[0]);
  const headerMap = rawHeaders.map((h) => resolveField(h));
  const keywordIndex = headerMap.findIndex((h) => h === "keyword");
  if (keywordIndex === -1) {
    return NextResponse.json({ created: 0, skipped: 0, errors: ["Missing required 'keyword' column"] }, { status: 400 });
  }

  const errors: string[] = [];
  const pending = new Map<
    string,
    {
      keyword: string;
      monthlyVolume: number | null;
      difficulty: number | null;
      intent: KeywordIntent | null;
      cluster: string | null;
      priority: KeywordPriority;
    }
  >();

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    const cols = splitCsvRow(lines[i]);
    const keyword = (cols[keywordIndex] ?? "").trim();
    if (!keyword) {
      continue;
    }
    let monthlyVolume: number | null = null;
    let difficulty: number | null = null;
    let intent: KeywordIntent | null = null;
    let cluster: string | null = null;
    let priority: KeywordPriority = "MEDIUM";

    for (let c = 0; c < cols.length; c++) {
      const field = headerMap[c];
      if (!field) continue;
      const raw = cols[c]?.trim() ?? "";
      if (!raw || field === "keyword") continue;

      if (field === "monthlyVolume") {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0) {
          errors.push(`Row ${rowNum}: invalid monthly volume`);
          continue;
        }
        monthlyVolume = Math.round(n);
      } else if (field === "difficulty") {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0 || n > 100) {
          errors.push(`Row ${rowNum}: difficulty must be 0-100`);
          continue;
        }
        difficulty = Math.round(n);
      } else if (field === "intent") {
        const v = raw.toUpperCase() as KeywordIntent;
        if (!INTENT_SET.has(v)) {
          errors.push(`Row ${rowNum}: invalid intent '${raw}'`);
          continue;
        }
        intent = v;
      } else if (field === "cluster") {
        cluster = raw || null;
      } else if (field === "priority") {
        const v = raw.toUpperCase() as KeywordPriority;
        if (!PRIORITY_SET.has(v)) {
          errors.push(`Row ${rowNum}: invalid priority '${raw}'`);
          continue;
        }
        priority = v;
      }
    }

    const normalized = keyword.toLowerCase();
    if (!pending.has(normalized)) {
      pending.set(normalized, {
        keyword,
        monthlyVolume,
        difficulty,
        intent,
        cluster,
        priority,
      });
    }
  }

  const incoming = [...pending.values()];
  if (!incoming.length) {
    return NextResponse.json({ created: 0, skipped: lines.length - 1, errors });
  }

  const existing = await prisma.keyword.findMany({
    where: {
      clientId,
      OR: incoming.map((item) => ({
        keyword: { equals: item.keyword, mode: "insensitive" },
      })),
    },
    select: { keyword: true },
  });
  const existingSet = new Set(existing.map((e) => e.keyword.toLowerCase()));
  const toCreate = incoming.filter((item) => !existingSet.has(item.keyword.toLowerCase()));

  if (toCreate.length) {
    await prisma.keyword.createMany({
      data: toCreate.map((row) => ({
        clientId,
        keyword: row.keyword,
        monthlyVolume: row.monthlyVolume,
        difficulty: row.difficulty,
        intent: row.intent,
        cluster: row.cluster,
        priority: row.priority,
        status: "NEW",
      })),
    });
  }

  return NextResponse.json({
    created: toCreate.length,
    skipped: incoming.length - toCreate.length,
    errors,
  });
}
