import { differenceInDays, subMonths } from "date-fns";
import { prisma } from "@/lib/db";

export async function getStaleContent(clientId: string) {
  const cutoff = subMonths(new Date(), 12);
  return prisma.contentPiece.findMany({
    where: {
      clientId,
      status: { in: ["PUBLISHED", "APPROVED"] },
      updatedAt: { lt: cutoff },
      isRefresh: false,
    },
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      title: true,
      type: true,
      primaryKeyword: true,
      publishedUrl: true,
      status: true,
      updatedAt: true,
    },
  });
}

export async function getRefreshCandidates(clientId: string) {
  const stale = await getStaleContent(clientId);
  const manuallyFlagged = await prisma.contentPiece.findMany({
    where: {
      clientId,
      isRefresh: true,
      status: { in: ["PUBLISHED", "APPROVED", "IN_REVIEW", "DRAFT"] },
    },
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      title: true,
      type: true,
      primaryKeyword: true,
      publishedUrl: true,
      status: true,
      updatedAt: true,
    },
  });

  return {
    stale: stale.map((row) => ({
      ...row,
      daysSinceUpdate: Math.max(0, differenceInDays(new Date(), row.updatedAt)),
    })),
    manuallyFlagged: manuallyFlagged.map((row) => ({
      ...row,
      daysSinceUpdate: Math.max(0, differenceInDays(new Date(), row.updatedAt)),
    })),
  };
}
