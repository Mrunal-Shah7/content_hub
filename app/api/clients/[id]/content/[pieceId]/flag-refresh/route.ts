import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { flagRefreshBodySchema } from "@/lib/validations/refresh";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = flagRefreshBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
    select: { id: true },
  });
  if (!piece) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.contentPiece.update({
    where: { id: piece.id },
    data: {
      isRefresh: parsed.data.flag,
      ...(parsed.data.publishedUrl !== undefined ? { publishedUrl: parsed.data.publishedUrl } : {}),
    },
  });
  return NextResponse.json(updated);
}
