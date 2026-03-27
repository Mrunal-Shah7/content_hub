import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createContentVersionRecord } from "@/lib/contentVersion";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string; versionId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { id, pieceId, versionId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  const vId = uuidParamSchema.safeParse(versionId);
  if (!clientId.success || !pId.success || !vId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const oldVersion = await prisma.contentVersion.findFirst({
    where: { id: vId.data, contentPieceId: pId.data },
  });
  if (!oldVersion) {
    return NextResponse.json({ error: "Version not found" }, { status: 404 });
  }

  const jsonValue = oldVersion.contentJson as Prisma.InputJsonValue;

  const result = await prisma.$transaction(async (tx) => {
    const newVersion = await createContentVersionRecord(tx, {
      contentPieceId: pId.data,
      contentJson: jsonValue,
      contentHtml: oldVersion.contentHtml,
      promptUsed: oldVersion.promptUsed ?? piece.promptUsed ?? null,
      editedBy: auth.userId,
      changeNote: `Restored from version ${oldVersion.versionNumber}`,
    });
    const updatedPiece = await tx.contentPiece.update({
      where: { id: pId.data },
      data: {
        contentJson: jsonValue,
        contentHtml: oldVersion.contentHtml,
        promptUsed: oldVersion.promptUsed ?? piece.promptUsed ?? null,
      },
    });
    return { newVersion, updatedPiece };
  });

  return NextResponse.json(result);
}
