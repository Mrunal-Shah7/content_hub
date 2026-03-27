import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, requireClientAccess } from "@/lib/auth";
import { updateClientSchema, uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const client = await prisma.client.findUnique({ where: { id: idParsed.data } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  return NextResponse.json(client);
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateClientSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const raw = parsed.data;
  const data = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => v !== undefined),
  ) as Record<string, unknown>;
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const topLevelKeys = Object.keys(data);
  const isBusinessContextOnly =
    topLevelKeys.length === 1 && topLevelKeys[0] === "businessContext";
  if (isBusinessContextOnly) {
    const access = await requireClientAccess(undefined, idParsed.data);
    if (access instanceof NextResponse) return access;
  } else {
    const admin = await requireAdmin();
    if (admin instanceof NextResponse) return admin;
  }

  try {
    const client = await prisma.client.update({
      where: { id: idParsed.data },
      data,
    });
    return NextResponse.json(client);
  } catch {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  try {
    await prisma.client.delete({ where: { id: idParsed.data } });
  } catch {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Client deleted" });
}
