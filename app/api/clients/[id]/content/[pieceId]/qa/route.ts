import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveQAResultToPiece } from "@/lib/generationQa";
import { qaFailureResult, runQACheck } from "@/lib/qaValidator";
import type { QAResult } from "@/types";
import { qaRunBodySchema } from "@/lib/validations/content";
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
    const text = await request.text();
    if (text.trim()) body = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsedBody = qaRunBodySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Validation failed", details: parsedBody.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const html =
    (typeof parsedBody.data.contentHtml === "string" && parsedBody.data.contentHtml.trim()
      ? parsedBody.data.contentHtml
      : piece.contentHtml) ?? "";
  if (!html.trim()) {
    return NextResponse.json({ error: "No content to check" }, { status: 400 });
  }

  const metaTitle =
    parsedBody.data.metaTitle !== undefined ? parsedBody.data.metaTitle : piece.metaTitle;
  const metaDescription =
    parsedBody.data.metaDescription !== undefined ? parsedBody.data.metaDescription : piece.metaDescription;

  let qa: QAResult;
  try {
    const out = await runQACheck({
      contentHtml: html,
      primaryKeyword: piece.primaryKeyword,
      wordCountTarget: piece.wordCountTarget,
      contentType: piece.type,
      metaTitle,
      metaDescription,
      clientId: clientId.data,
      userId: auth.userId,
      contentPieceId: piece.id,
    });
    qa = out.qa;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "QA check failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const updated = await saveQAResultToPiece(piece.id, qa, piece.status);

  return NextResponse.json({
    qaPassed: updated.qaPassed,
    qaNotes: qa,
    status: updated.status,
  });
}
