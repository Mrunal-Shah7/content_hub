import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { updateKeywordSchema } from "@/lib/validations/keyword";

type RouteContext = { params: Promise<{ id: string; kwId: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const { id, kwId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const keywordId = uuidParamSchema.safeParse(kwId);
  if (!clientId.success || !keywordId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.keyword.findFirst({
    where: { id: keywordId.data, clientId: clientId.data },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Keyword not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateKeywordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const updated = await prisma.keyword.update({
    where: { id: existing.id },
    data: {
      ...(data.keyword !== undefined ? { keyword: data.keyword.trim() } : {}),
      ...(data.monthlyVolume !== undefined ? { monthlyVolume: data.monthlyVolume } : {}),
      ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
      ...(data.intent !== undefined ? { intent: data.intent } : {}),
      ...(data.cluster !== undefined
        ? { cluster: data.cluster && data.cluster.trim() ? data.cluster.trim() : null }
        : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, kwId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const keywordId = uuidParamSchema.safeParse(kwId);
  if (!clientId.success || !keywordId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.keyword.findFirst({
    where: { id: keywordId.data, clientId: clientId.data },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Keyword not found" }, { status: 404 });
  }

  await prisma.keyword.delete({ where: { id: existing.id } });
  return NextResponse.json({ message: "Keyword deleted" });
}
