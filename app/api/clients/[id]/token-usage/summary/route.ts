import { NextResponse } from "next/server";
import { format } from "date-fns";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listDaysInMonth, resolveDashboardMonth } from "@/lib/dashboardMonth";
import { tokenUsageSummaryQuerySchema } from "@/lib/validations/dashboard";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

type Slice = { tokens: number; cost: number; callCount: number };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = tokenUsageSummaryQuerySchema.safeParse({ month: sp.get("month") ?? undefined });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const { monthStart, monthEnd } = resolveDashboardMonth(q.data.month);
  const clientId = idParsed.data;

  const monthWhere = {
    clientId,
    createdAt: { gte: monthStart, lte: monthEnd },
  };

  const [totals, byModelRows, byPurposeRows, allLogsInMonth] = await Promise.all([
    prisma.tokenUsageLog.aggregate({
      where: monthWhere,
      _sum: { totalTokens: true, costEstimate: true },
    }),
    prisma.tokenUsageLog.groupBy({
      by: ["model"],
      where: monthWhere,
      _sum: { totalTokens: true, costEstimate: true },
      _count: true,
    }),
    prisma.tokenUsageLog.groupBy({
      by: ["purpose"],
      where: monthWhere,
      _sum: { totalTokens: true, costEstimate: true },
      _count: true,
    }),
    prisma.tokenUsageLog.findMany({
      where: monthWhere,
      select: {
        createdAt: true,
        totalTokens: true,
        costEstimate: true,
      },
    }),
  ]);

  const totalTokens = totals._sum.totalTokens ?? 0;
  const rawCost = totals._sum.costEstimate ?? 0;
  const totalCost = Math.round((rawCost + Number.EPSILON) * 10_000) / 10_000;

  const byModel: Record<string, Slice> = {};
  for (const row of byModelRows) {
    byModel[row.model] = {
      tokens: row._sum.totalTokens ?? 0,
      cost: Math.round(((row._sum.costEstimate ?? 0) + Number.EPSILON) * 10_000) / 10_000,
      callCount: row._count,
    };
  }

  const byPurpose: Record<string, Slice> = {};
  for (const row of byPurposeRows) {
    byPurpose[row.purpose] = {
      tokens: row._sum.totalTokens ?? 0,
      cost: Math.round(((row._sum.costEstimate ?? 0) + Number.EPSILON) * 10_000) / 10_000,
      callCount: row._count,
    };
  }

  const dayMap = new Map<string, { tokens: number; cost: number }>();
  for (const log of allLogsInMonth) {
    const key = format(log.createdAt, "yyyy-MM-dd");
    const cur = dayMap.get(key) ?? { tokens: 0, cost: 0 };
    cur.tokens += log.totalTokens;
    cur.cost += log.costEstimate ?? 0;
    dayMap.set(key, cur);
  }

  const days = listDaysInMonth(monthStart, monthEnd);
  const dailyUsage = days.map((d) => {
    const key = format(d, "yyyy-MM-dd");
    const cur = dayMap.get(key) ?? { tokens: 0, cost: 0 };
    return {
      date: key,
      tokens: cur.tokens,
      cost: Math.round((cur.cost + Number.EPSILON) * 10_000) / 10_000,
    };
  });

  return NextResponse.json({
    totalTokens,
    totalCost,
    byModel,
    byPurpose,
    dailyUsage,
  });
}
