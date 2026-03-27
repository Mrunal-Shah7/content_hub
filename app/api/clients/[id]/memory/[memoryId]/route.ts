import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string; memoryId: string }> };

const putSchema = z.object({
  content: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});

export async function PUT(request: Request, context: RouteContext) {
  const { id, memoryId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const mId = uuidParamSchema.safeParse(memoryId);
  if (!clientId.success || !mId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.clientMemory.findFirst({
    where: { id: mId.data, clientId: clientId.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.clientMemory.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.content !== undefined ? { content: parsed.data.content } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, memoryId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const mId = uuidParamSchema.safeParse(memoryId);
  if (!clientId.success || !mId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.clientMemory.findFirst({
    where: { id: mId.data, clientId: clientId.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.clientMemory.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
