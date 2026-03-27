import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { qaFailureResult } from "@/lib/qaValidator";
import type { QAStoredNotes, QAResult } from "@/types";
import { qaOverrideBodySchema } from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

function isQAResultShape(o: unknown): o is QAResult {
  return Boolean(o && typeof o === "object" && "word_count" in o && typeof (o as QAResult).word_count === "number");
}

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

  const parsed = qaOverrideBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const reason = parsed.data.reason?.trim() ?? "";
  const prev = piece.qaNotes;
  const base: QAStoredNotes = isQAResultShape(prev)
    ? { ...(prev as QAStoredNotes) }
    : { ...qaFailureResult("No prior QA result"), overall_pass: false };

  const merged: QAStoredNotes = parsed.data.override
    ? {
        ...base,
        overridden: true,
        override_reason: reason || base.override_reason || "",
      }
    : {
        ...base,
        overridden: false,
        override_reason: undefined,
      };

  let nextStatus = piece.status;
  if (parsed.data.override && piece.status === "DRAFT") {
    nextStatus = "IN_REVIEW";
  }

  const updated = await prisma.contentPiece.update({
    where: { id: piece.id },
    data: {
      qaPassed: parsed.data.override,
      qaNotes: merged as unknown as Prisma.InputJsonValue,
      status: nextStatus,
    },
  });

  return NextResponse.json({
    qaPassed: updated.qaPassed,
    qaNotes: merged,
    status: updated.status,
  });
}
