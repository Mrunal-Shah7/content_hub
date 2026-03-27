import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireClientAccess } from "@/lib/auth";
import { brandVoiceSchema, uuidParamSchema } from "@/lib/validations/client";
import type { BrandVoice } from "@/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const client = await prisma.client.findUnique({
    where: { id: idParsed.data },
    select: { brandVoice: true },
  });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  return NextResponse.json({ brandVoice: client.brandVoice as BrandVoice | null });
}

export async function PUT(request: Request, context: RouteContext) {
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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = brandVoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const bv = parsed.data as BrandVoice;

  try {
    const client = await prisma.client.update({
      where: { id: idParsed.data },
      data: {
        brandVoice: bv as object,
        industry: bv.industry,
        targetAudience: bv.target_audience,
      },
    });
    return NextResponse.json(client.brandVoice as BrandVoice);
  } catch {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
}
