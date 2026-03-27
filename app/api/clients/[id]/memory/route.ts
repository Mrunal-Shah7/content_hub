import { MemoryCategory } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin, requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string }> };

const postSchema = z.object({
  category: z.nativeEnum(MemoryCategory),
  content: z.string().min(1),
});

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  if (!clientId.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const categoryRaw = sp.get("category");
  const category =
    categoryRaw && Object.values(MemoryCategory).includes(categoryRaw as MemoryCategory)
      ? (categoryRaw as MemoryCategory)
      : undefined;
  const isActiveParam = sp.get("isActive");
  const isActive =
    isActiveParam === "true" ? true : isActiveParam === "false" ? false : undefined;
  const contentPieceId = sp.get("contentPieceId") ?? undefined;
  const limit = Math.min(200, Math.max(1, Number(sp.get("limit")) || 50));

  const where = {
    clientId: clientId.data,
    ...(category ? { category } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(contentPieceId ? { contentPieceId } : {}),
  };

  const [rows, totalActive, byCat] = await Promise.all([
    prisma.clientMemory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        contentPiece: { select: { id: true, title: true } },
      },
    }),
    prisma.clientMemory.count({ where: { clientId: clientId.data, isActive: true } }),
    prisma.clientMemory.groupBy({
      by: ["category"],
      where: { clientId: clientId.data, isActive: true },
      _count: { _all: true },
    }),
  ]);

  const byCategory = {
    CLAIMS_AND_STATS: 0,
    CONTENT_PREFERENCES: 0,
    TOPICS_COVERED: 0,
  };
  for (const g of byCat) {
    byCategory[g.category] = g._count._all;
  }

  return NextResponse.json({
    memories: rows.map((m) => ({
      id: m.id,
      category: m.category,
      content: m.content,
      source: m.source,
      contentPieceId: m.contentPieceId,
      contentPieceTitle: m.contentPiece?.title ?? null,
      isActive: m.isActive,
      createdAt: m.createdAt.toISOString(),
    })),
    stats: {
      totalActive,
      byCategory,
    },
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  if (!clientId.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const client = await prisma.client.findFirst({ where: { id: clientId.data } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const created = await prisma.clientMemory.create({
    data: {
      clientId: clientId.data,
      category: parsed.data.category,
      content: parsed.data.content,
      source: "MANUAL_ADMIN",
    },
  });

  return NextResponse.json(created);
}
