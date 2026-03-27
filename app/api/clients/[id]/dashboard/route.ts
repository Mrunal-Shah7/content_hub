import { ContentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveDashboardMonth } from "@/lib/dashboardMonth";
import { dashboardQuerySchema } from "@/lib/validations/dashboard";
import { uuidParamSchema } from "@/lib/validations/client";

const ALL_STATUSES: ContentStatus[] = [
  "PLANNED",
  "GENERATING",
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "PUBLISHED",
];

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
  const q = dashboardQuerySchema.safeParse({ month: sp.get("month") ?? undefined });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const { monthStart, monthEnd } = resolveDashboardMonth(q.data.month);

  const clientId = idParsed.data;

  const [
    totalContentPieces,
    generatedThisMonth,
    pendingReview,
    approvedThisMonth,
    tokenSums,
    statusGroups,
    recentRows,
  ] = await Promise.all([
    prisma.contentPiece.count({ where: { clientId } }),
    prisma.contentPiece.count({
      where: {
        clientId,
        createdAt: { gte: monthStart, lte: monthEnd },
      },
    }),
    prisma.contentPiece.count({
      where: { clientId, status: "IN_REVIEW" },
    }),
    prisma.contentPiece.count({
      where: {
        clientId,
        status: "APPROVED",
        updatedAt: { gte: monthStart, lte: monthEnd },
      },
    }),
    prisma.tokenUsageLog.aggregate({
      where: {
        clientId,
        createdAt: { gte: monthStart, lte: monthEnd },
      },
      _sum: { totalTokens: true, costEstimate: true },
    }),
    prisma.contentPiece.groupBy({
      by: ["status"],
      where: { clientId },
      _count: true,
    }),
    prisma.contentPiece.findMany({
      where: { clientId },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        type: true,
        blogSubtype: true,
        status: true,
        qaPassed: true,
        modelUsed: true,
        primaryKeyword: true,
        updatedAt: true,
        createdAt: true,
        assignedTo: { select: { name: true } },
      },
    }),
  ]);

  const tokenUsageThisMonth = tokenSums._sum.totalTokens ?? 0;
  const rawCost = tokenSums._sum.costEstimate ?? 0;
  const estimatedCostThisMonth = Math.round((rawCost + Number.EPSILON) * 10_000) / 10_000;

  const statusDistribution = ALL_STATUSES.reduce(
    (acc, s) => {
      acc[s] = 0;
      return acc;
    },
    {} as Record<ContentStatus, number>,
  );
  for (const row of statusGroups) {
    statusDistribution[row.status] = row._count;
  }

  const recentContentPieces = recentRows.map((r) => ({
    id: r.id,
    title: r.title,
    type: r.type,
    blogSubtype: r.blogSubtype,
    status: r.status,
    qaPassed: r.qaPassed,
    modelUsed: r.modelUsed,
    assignedToName: r.assignedTo?.name ?? null,
    primaryKeyword: r.primaryKeyword,
    updatedAt: r.updatedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));

  return NextResponse.json({
    metrics: {
      totalContentPieces,
      generatedThisMonth,
      pendingReview,
      approvedThisMonth,
      tokenUsageThisMonth,
      estimatedCostThisMonth,
    },
    statusDistribution,
    recentContentPieces,
  });
}
