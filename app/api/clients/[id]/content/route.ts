import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  createContentPieceSchema,
  listContentQuerySchema,
} from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = listContentQuerySchema.safeParse({
    type: sp.get("type") ?? undefined,
    status: sp.get("status") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const { type, status, page, limit } = q.data;
  const skip = (page - 1) * limit;

  const where: Prisma.ContentPieceWhereInput = {
    clientId: idParsed.data,
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.contentPiece.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        title: true,
        type: true,
        blogSubtype: true,
        pageType: true,
        status: true,
        assignedToId: true,
        primaryKeyword: true,
        qaPassed: true,
        modelUsed: true,
        isRefresh: true,
        publishedUrl: true,
        contentHtml: true,
        createdAt: true,
        updatedAt: true,
        assignedTo: { select: { name: true } },
      },
    }),
    prisma.contentPiece.count({ where }),
  ]);

  return NextResponse.json({
    items: rows,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createContentPieceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const scheduled =
    d.scheduledDate instanceof Date
      ? d.scheduledDate
      : typeof d.scheduledDate === "string"
        ? new Date(d.scheduledDate)
        : null;

  const piece = await prisma.contentPiece.create({
    data: {
      clientId: idParsed.data,
      assignedToId: auth.userId,
      title: d.title,
      type: d.type,
      blogSubtype: d.blogSubtype ?? undefined,
      pageType: d.pageType ?? undefined,
      primaryKeyword: d.primaryKeyword ?? undefined,
      wordCountTarget: d.wordCountTarget ?? undefined,
      scheduledDate: scheduled && !Number.isNaN(scheduled.getTime()) ? scheduled : undefined,
      status: "PLANNED",
    },
  });

  if (d.primaryKeyword?.trim()) {
    await prisma.keyword.updateMany({
      where: {
        clientId: idParsed.data,
        status: "NEW",
        keyword: { equals: d.primaryKeyword.trim(), mode: "insensitive" },
      },
      data: { status: "ASSIGNED" },
    });
  }

  return NextResponse.json(piece, { status: 201 });
}
