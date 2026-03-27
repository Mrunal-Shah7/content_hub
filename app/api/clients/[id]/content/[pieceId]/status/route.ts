import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { allowedNextStatuses, canTransitionContentStatus } from "@/lib/contentStatus";
import { updateContentStatusSchema } from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";
import { runMemoryAgent } from "@/lib/memoryAgent";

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

  const parsed = updateContentStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nextStatus = parsed.data.status;
  if (!canTransitionContentStatus(piece.status, nextStatus)) {
    const allowedNext = allowedNextStatuses(piece.status);
    return NextResponse.json(
      {
        error: `Invalid status transition from ${piece.status} to ${nextStatus}. Allowed next: ${allowedNext.length ? allowedNext.join(", ") : "none (use generation or QA flows where applicable)."}`,
        allowedNext,
      },
      { status: 400 },
    );
  }

  const updated = await prisma.contentPiece.update({
    where: { id: piece.id },
    data: { status: nextStatus },
  });

  if (nextStatus === "PUBLISHED" && piece.primaryKeyword?.trim()) {
    await prisma.keyword.updateMany({
      where: {
        clientId: clientId.data,
        status: "ASSIGNED",
        keyword: { equals: piece.primaryKeyword.trim(), mode: "insensitive" },
      },
      data: { status: "PUBLISHED" },
    });
  }

  if (nextStatus === "APPROVED") {
    void runMemoryAgent({
      contentPieceId: piece.id,
      clientId: clientId.data,
      userId: auth.userId,
    }).catch((err) => {
      console.error("[memoryAgent]", err);
    });
  }

  return NextResponse.json(updated);
}
