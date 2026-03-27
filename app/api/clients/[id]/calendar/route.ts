import { format } from "date-fns";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  createCalendarEntrySchema,
  listCalendarQuerySchema,
} from "@/lib/validations/calendar";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

function parseDateInput(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = listCalendarQuerySchema.safeParse({
    month: sp.get("month") ?? undefined,
    platform: sp.get("platform") ?? undefined,
    status: sp.get("status") ?? undefined,
    assignedTo: sp.get("assignedTo") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const rows = await prisma.contentCalendar.findMany({
    where: {
      clientId: idParsed.data,
      month: q.data.month,
      ...(q.data.platform ? { platform: q.data.platform } : {}),
      ...(q.data.status || q.data.assignedTo
        ? {
            contentPiece: {
              ...(q.data.status ? { status: q.data.status } : {}),
              ...(q.data.assignedTo ? { assignedToId: q.data.assignedTo } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ plannedDate: "asc" }, { createdAt: "asc" }],
    include: {
      contentPiece: {
        select: {
          id: true,
          title: true,
          type: true,
          blogSubtype: true,
          status: true,
          modelUsed: true,
          primaryKeyword: true,
          assignedToId: true,
          assignedTo: { select: { name: true } },
        },
      },
    },
  });

  return NextResponse.json({
    entries: rows.map((row) => ({
      id: row.id,
      clientId: row.clientId,
      contentPieceId: row.contentPieceId,
      plannedDate: row.plannedDate.toISOString(),
      platform: row.platform,
      month: row.month,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      contentPiece: row.contentPiece
        ? {
            id: row.contentPiece.id,
            title: row.contentPiece.title,
            type: row.contentPiece.type,
            blogSubtype: row.contentPiece.blogSubtype,
            status: row.contentPiece.status,
            modelUsed: row.contentPiece.modelUsed,
            primaryKeyword: row.contentPiece.primaryKeyword,
            assignedToId: row.contentPiece.assignedToId ?? null,
            assignedToName: row.contentPiece.assignedTo?.name ?? null,
          }
        : null,
    })),
  });
}

export async function POST(request: Request, context: RouteContext) {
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
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createCalendarEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const plannedDate = parseDateInput(parsed.data.plannedDate);
  if (!plannedDate) {
    return NextResponse.json({ error: "Invalid plannedDate" }, { status: 400 });
  }

  if (parsed.data.contentPieceId) {
    const piece = await prisma.contentPiece.findFirst({
      where: { id: parsed.data.contentPieceId, clientId: idParsed.data },
      select: { id: true },
    });
    if (!piece) {
      return NextResponse.json({ error: "Linked content piece not found in this client" }, { status: 404 });
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const entry = await tx.contentCalendar.create({
      data: {
        clientId: idParsed.data,
        contentPieceId: parsed.data.contentPieceId ?? null,
        plannedDate,
        platform: parsed.data.platform,
        month: format(plannedDate, "yyyy-MM"),
        notes: parsed.data.notes ?? null,
      },
      include: {
        contentPiece: {
          select: {
            id: true,
            title: true,
            type: true,
            blogSubtype: true,
            status: true,
            modelUsed: true,
            primaryKeyword: true,
            assignedToId: true,
            assignedTo: { select: { name: true } },
          },
        },
      },
    });

    if (parsed.data.contentPieceId) {
      await tx.contentPiece.update({
        where: { id: parsed.data.contentPieceId },
        data: { scheduledDate: plannedDate },
      });
    }

    return entry;
  });

  return NextResponse.json(
    {
      id: created.id,
      clientId: created.clientId,
      contentPieceId: created.contentPieceId,
      plannedDate: created.plannedDate.toISOString(),
      platform: created.platform,
      month: created.month,
      notes: created.notes,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      contentPiece: created.contentPiece
        ? {
            id: created.contentPiece.id,
            title: created.contentPiece.title,
            type: created.contentPiece.type,
            blogSubtype: created.contentPiece.blogSubtype,
            status: created.contentPiece.status,
            modelUsed: created.contentPiece.modelUsed,
            primaryKeyword: created.contentPiece.primaryKeyword,
            assignedToId: created.contentPiece.assignedToId ?? null,
            assignedToName: created.contentPiece.assignedTo?.name ?? null,
          }
        : null,
    },
    { status: 201 },
  );
}
