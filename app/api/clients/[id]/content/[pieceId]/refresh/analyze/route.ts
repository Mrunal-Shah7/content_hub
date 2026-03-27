import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runGapAnalysis } from "@/lib/refreshAnalyzer";
import { refreshAnalyzeBodySchema } from "@/lib/validations/refresh";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    /* optional */
  }
  const parsed = refreshAnalyzeBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
    select: { id: true, contentHtml: true, primaryKeyword: true },
  });
  if (!piece) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!piece.contentHtml?.trim()) {
    return NextResponse.json({ error: "Content is empty. Nothing to analyze." }, { status: 400 });
  }

  const gap = await runGapAnalysis({
    contentPieceId: piece.id,
    clientId: clientId.data,
    userId: auth.userId,
    existingContent: piece.contentHtml,
    primaryKeyword: piece.primaryKeyword ?? undefined,
    competitorNotes: parsed.data.competitorNotes,
  });

  const { tokenUsage, ...gapAnalysis } = gap;
  return NextResponse.json({ gapAnalysis, tokenUsage });
}
