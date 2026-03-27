import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveDashboardMonth } from "@/lib/dashboardMonth";
import { tokenUsageListQuerySchema } from "@/lib/validations/dashboard";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = tokenUsageListQuerySchema.safeParse({
    month: sp.get("month") ?? undefined,
    purpose: sp.get("purpose") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const { monthStart, monthEnd } = resolveDashboardMonth(q.data.month);
  const { page, limit, purpose } = q.data;
  const skip = (page - 1) * limit;

  const where = {
    clientId: idParsed.data,
    createdAt: { gte: monthStart, lte: monthEnd } as const,
    ...(purpose ? { purpose } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.tokenUsageLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        model: true,
        inputTokens: true,
        outputTokens: true,
        totalTokens: true,
        maxTokensSent: true,
        costEstimate: true,
        purpose: true,
        contentPieceId: true,
        createdAt: true,
        contentPiece: { select: { title: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.tokenUsageLog.count({ where }),
  ]);

  const logs = rows.map((r) => ({
    id: r.id,
    model: r.model,
    inputTokens: r.inputTokens,
    outputTokens: r.outputTokens,
    totalTokens: r.totalTokens,
    maxTokensSent: r.maxTokensSent,
    costEstimate: r.costEstimate ?? 0,
    purpose: r.purpose,
    contentPieceId: r.contentPieceId,
    contentPieceTitle: r.contentPiece?.title ?? null,
    userName: r.user.name,
    createdAt: r.createdAt.toISOString(),
  }));

  return NextResponse.json({
    logs,
    total,
    page,
    limit,
  });
}
