import { format } from "date-fns";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateCalendarEntrySchema } from "@/lib/validations/calendar";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; entryId: string }> };

function parseDateInput(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function PUT(request: Request, context: RouteContext) {
  const { id, entryId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const eId = uuidParamSchema.safeParse(entryId);
  if (!clientId.success || !eId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.contentCalendar.findFirst({
    where: { id: eId.data, clientId: clientId.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Calendar entry not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateCalendarEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const updateData: {
    plannedDate?: Date;
    month?: string;
    platform?: typeof existing.platform;
    contentPieceId?: string | null;
    notes?: string | null;
  } = {};

  if (d.plannedDate !== undefined) {
    const plannedDate = parseDateInput(d.plannedDate);
    if (!plannedDate) {
      return NextResponse.json({ error: "Invalid plannedDate" }, { status: 400 });
    }
    updateData.plannedDate = plannedDate;
    updateData.month = format(plannedDate, "yyyy-MM");
  }
  if (d.platform !== undefined) updateData.platform = d.platform;
  if (d.notes !== undefined) updateData.notes = d.notes ?? null;
  if (d.contentPieceId !== undefined) {
    if (d.contentPieceId) {
      const piece = await prisma.contentPiece.findFirst({
        where: { id: d.contentPieceId, clientId: clientId.data },
        select: { id: true },
      });
      if (!piece) {
        return NextResponse.json({ error: "Linked content piece not found in this client" }, { status: 404 });
      }
      updateData.contentPieceId = d.contentPieceId;
    } else {
      updateData.contentPieceId = null;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const entry = await tx.contentCalendar.update({
      where: { id: eId.data },
      data: updateData,
      include: {
        contentPiece: {
          select: {
            id: true,
            title: true,
            type: true,
            blogSubtype: true,
            status: true,
            primaryKeyword: true,
            assignedToId: true,
            assignedTo: { select: { name: true } },
          },
        },
      },
    });

    if (updateData.plannedDate && entry.contentPieceId) {
      await tx.contentPiece.update({
        where: { id: entry.contentPieceId },
        data: { scheduledDate: updateData.plannedDate },
      });
    }

    return entry;
  });

  return NextResponse.json({
    id: updated.id,
    clientId: updated.clientId,
    contentPieceId: updated.contentPieceId,
    plannedDate: updated.plannedDate.toISOString(),
    platform: updated.platform,
    month: updated.month,
    notes: updated.notes,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
    contentPiece: updated.contentPiece
      ? {
          id: updated.contentPiece.id,
          title: updated.contentPiece.title,
          type: updated.contentPiece.type,
          blogSubtype: updated.contentPiece.blogSubtype,
          status: updated.contentPiece.status,
          primaryKeyword: updated.contentPiece.primaryKeyword,
          assignedToId: updated.contentPiece.assignedToId ?? null,
          assignedToName: updated.contentPiece.assignedTo?.name ?? null,
        }
      : null,
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, entryId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const eId = uuidParamSchema.safeParse(entryId);
  if (!clientId.success || !eId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.contentCalendar.findFirst({
    where: { id: eId.data, clientId: clientId.data },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Calendar entry not found" }, { status: 404 });
  }

  await prisma.contentCalendar.delete({
    where: { id: eId.data },
  });

  return NextResponse.json({ message: "Calendar entry deleted" });
}
