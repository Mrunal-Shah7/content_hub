import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const guard = await requireClientAccess(undefined, clientId.data);
  if (guard instanceof NextResponse) return guard;

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
    select: { id: true },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const versions = await prisma.contentVersion.findMany({
    where: { contentPieceId: pId.data },
    orderBy: { versionNumber: "desc" },
    select: {
      id: true,
      versionNumber: true,
      promptUsed: true,
      editedBy: true,
      changeNote: true,
      createdAt: true,
    },
  });

  const userIds = [...new Set(versions.map((v) => v.editedBy).filter((x): x is string => Boolean(x)))];
  const users =
    userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true },
        })
      : [];
  const nameById = Object.fromEntries(users.map((u) => [u.id, u.name]));

  return NextResponse.json(
    versions.map((v) => ({
      ...v,
      editedByName: v.editedBy ? (nameById[v.editedBy] ?? null) : null,
    })),
  );
}
