import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string; pieceId: string; requestId: string }> };

const patchSchema = z.object({
  status: z.enum(["REJECTED"]),
});

export async function PATCH(request: Request, context: RouteContext) {
  const { id, pieceId, requestId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  const rId = uuidParamSchema.safeParse(requestId);
  if (!clientId.success || !pId.success || !rId.success) {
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

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const row = await prisma.changeRequest.findFirst({
    where: {
      id: rId.data,
      contentPieceId: pId.data,
      userId: auth.userId,
      contentPiece: { clientId: clientId.data },
    },
  });
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.changeRequest.update({
    where: { id: row.id },
    data: { status: "REJECTED" },
  });

  return NextResponse.json(updated);
}
