import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import {
  createKeywordBulkSchema,
  createKeywordSingleSchema,
  listKeywordsQuerySchema,
} from "@/lib/validations/keyword";

type RouteContext = { params: Promise<{ id: string }> };

type KeywordCreateInput = {
  keyword: string;
  monthlyVolume?: number | null;
  difficulty?: number | null;
  intent?: "INFORMATIONAL" | "COMMERCIAL" | "TRANSACTIONAL" | "NAVIGATIONAL" | null;
  cluster?: string | null;
  priority?: "HIGH" | "MEDIUM" | "LOW";
};

function normalizeKeyword(value: string) {
  return value.trim().toLowerCase();
}

function sanitizeCreateInput(item: KeywordCreateInput) {
  return {
    keyword: item.keyword.trim(),
    monthlyVolume: item.monthlyVolume ?? null,
    difficulty: item.difficulty ?? null,
    intent: item.intent ?? null,
    cluster: item.cluster?.trim() ? item.cluster.trim() : null,
    priority: item.priority ?? "MEDIUM",
    status: "NEW" as const,
  };
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const clientIdParsed = uuidParamSchema.safeParse(id);
  if (!clientIdParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }
  const clientId = clientIdParsed.data;

  const auth = await requireClientAccess(undefined, clientId);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const parsed = listKeywordsQuerySchema.safeParse({
    search: sp.get("search") ?? undefined,
    intent: sp.get("intent") ?? undefined,
    cluster: sp.get("cluster") ?? undefined,
    priority: sp.get("priority") ?? undefined,
    status: sp.get("status") ?? undefined,
    sortBy: sp.get("sortBy") ?? undefined,
    sortOrder: sp.get("sortOrder") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query", details: parsed.error.flatten() }, { status: 400 });
  }

  const { search, intent, cluster, priority, status, sortBy, sortOrder, page, limit } = parsed.data;
  const skip = (page - 1) * limit;

  const where: Prisma.KeywordWhereInput = {
    clientId,
    ...(search ? { keyword: { contains: search, mode: "insensitive" } } : {}),
    ...(intent ? { intent } : {}),
    ...(cluster ? { cluster } : {}),
    ...(priority ? { priority } : {}),
    ...(status ? { status } : {}),
  };

  const orderBy: Prisma.KeywordOrderByWithRelationInput = { [sortBy]: sortOrder };

  const [keywords, total, clusterRows, priorityStats, statusStats] = await Promise.all([
    prisma.keyword.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      select: {
        id: true,
        keyword: true,
        monthlyVolume: true,
        difficulty: true,
        intent: true,
        cluster: true,
        priority: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.keyword.count({ where }),
    prisma.keyword.findMany({
      where: { clientId, cluster: { not: null } },
      distinct: ["cluster"],
      select: { cluster: true },
      orderBy: { cluster: "asc" },
    }),
    prisma.keyword.groupBy({ by: ["priority"], where: { clientId }, _count: true }),
    prisma.keyword.groupBy({ by: ["status"], where: { clientId }, _count: true }),
  ]);

  const byPriority = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const row of priorityStats) byPriority[row.priority] = row._count;
  const byStatus = { NEW: 0, ASSIGNED: 0, PUBLISHED: 0 };
  for (const row of statusStats) byStatus[row.status] = row._count;

  return NextResponse.json({
    keywords,
    total,
    page,
    limit,
    clusters: clusterRows.map((r) => r.cluster).filter((v): v is string => Boolean(v)),
    stats: {
      total: byPriority.HIGH + byPriority.MEDIUM + byPriority.LOW,
      byPriority,
      byStatus,
    },
  });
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

  const isBulk = Boolean(body && typeof body === "object" && "keywords" in body);
  if (!isBulk) {
    const parsed = createKeywordSingleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const candidate = sanitizeCreateInput(parsed.data);
    const exists = await prisma.keyword.findFirst({
      where: {
        clientId,
        keyword: { equals: candidate.keyword, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json({ error: "Keyword already exists" }, { status: 409 });
    }

    const created = await prisma.keyword.create({
      data: {
        clientId,
        ...candidate,
      },
    });
    return NextResponse.json(created, { status: 201 });
  }

  const parsed = createKeywordBulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const normalizedIncomingMap = new Map<string, ReturnType<typeof sanitizeCreateInput>>();
  for (const item of parsed.data.keywords) {
    const prepared = sanitizeCreateInput(item);
    const key = normalizeKeyword(prepared.keyword);
    if (!key) continue;
    if (!normalizedIncomingMap.has(key)) {
      normalizedIncomingMap.set(key, prepared);
    }
  }
  const incoming = [...normalizedIncomingMap.values()];
  if (!incoming.length) {
    return NextResponse.json({ created: 0, skipped: parsed.data.keywords.length, keywords: [] });
  }

  const existing = await prisma.keyword.findMany({
    where: {
      clientId,
      OR: incoming.map((k) => ({ keyword: { equals: k.keyword, mode: "insensitive" } })),
    },
    select: { keyword: true },
  });
  const existingSet = new Set(existing.map((e) => normalizeKeyword(e.keyword)));
  const toCreate = incoming.filter((k) => !existingSet.has(normalizeKeyword(k.keyword)));

  if (toCreate.length) {
    await prisma.keyword.createMany({
      data: toCreate.map((k) => ({ clientId, ...k })),
    });
  }

  const createdRows =
    toCreate.length > 0
      ? await prisma.keyword.findMany({
          where: {
            clientId,
            OR: toCreate.map((k) => ({ keyword: { equals: k.keyword, mode: "insensitive" } })),
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

  return NextResponse.json({
    created: toCreate.length,
    skipped: parsed.data.keywords.length - toCreate.length,
    keywords: createdRows,
  });
}
