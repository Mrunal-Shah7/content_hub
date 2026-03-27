import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createContentVersionRecord } from "@/lib/contentVersion";
import { htmlToTipTapJson } from "@/lib/htmlToTiptap";
import { updateContentPieceSchema } from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
    include: {
      template: { select: { id: true, name: true } },
      clientTemplate: { select: { id: true, name: true } },
      changeRequests: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          request: true,
          sectionEdited: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const usageLogs = await prisma.tokenUsageLog.findMany({
    where: {
      clientId: clientId.data,
      contentPieceId: pId.data,
    },
    orderBy: { createdAt: "asc" },
    select: {
      purpose: true,
      model: true,
      inputTokens: true,
      outputTokens: true,
      totalTokens: true,
      maxTokensSent: true,
      costEstimate: true,
      createdAt: true,
    },
  });

  const tokenUsageTotals = usageLogs.reduce(
    (acc, row) => ({
      inputTokens: acc.inputTokens + row.inputTokens,
      outputTokens: acc.outputTokens + row.outputTokens,
      totalTokens: acc.totalTokens + row.totalTokens,
      costEstimate: acc.costEstimate + (row.costEstimate ?? 0),
      logCount: acc.logCount + 1,
    }),
    { inputTokens: 0, outputTokens: 0, totalTokens: 0, costEstimate: 0, logCount: 0 },
  );

  return NextResponse.json({
    ...piece,
    tokenUsageTotals: tokenUsageTotals.logCount > 0 ? tokenUsageTotals : null,
    tokenUsageBreakdown:
      usageLogs.length > 0
        ? usageLogs.map((u) => ({
            ...u,
            createdAt: u.createdAt.toISOString(),
          }))
        : null,
  });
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

  const existing = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateContentPieceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const data: Prisma.ContentPieceUpdateInput = {};

  const contentJsonProvided = d.contentJson !== undefined;
  const contentHtmlProvided = d.contentHtml !== undefined;
  const contentSave = contentJsonProvided || contentHtmlProvided;

  if (d.title !== undefined) data.title = d.title;
  if (d.blogSubtype !== undefined) data.blogSubtype = d.blogSubtype;
  if (d.pageType !== undefined) data.pageType = d.pageType;
  if (d.pageSections !== undefined) data.pageSections = d.pageSections as Prisma.InputJsonValue;
  if (d.primaryKeyword !== undefined) data.primaryKeyword = d.primaryKeyword;
  if (d.lsiKeywords !== undefined) data.lsiKeywords = d.lsiKeywords ?? [];
  if (d.paaQuestions !== undefined) data.paaQuestions = d.paaQuestions ?? [];
  if (d.hTagOutline !== undefined) data.hTagOutline = d.hTagOutline as Prisma.InputJsonValue;
  if (d.wordCountTarget !== undefined) data.wordCountTarget = d.wordCountTarget;
  if (d.contentJson !== undefined) data.contentJson = d.contentJson === null ? Prisma.DbNull : d.contentJson;
  if (d.contentHtml !== undefined) data.contentHtml = d.contentHtml;
  if (d.metaTitle !== undefined) data.metaTitle = d.metaTitle;
  if (d.metaDescription !== undefined) data.metaDescription = d.metaDescription;
  if (d.status !== undefined) data.status = d.status;
  if (d.qaPassed !== undefined) data.qaPassed = d.qaPassed;
  if (d.qaNotes !== undefined) data.qaNotes = d.qaNotes as Prisma.InputJsonValue;
  if (d.scheduledDate !== undefined) {
    const sd =
      d.scheduledDate instanceof Date
        ? d.scheduledDate
        : typeof d.scheduledDate === "string"
          ? new Date(d.scheduledDate)
          : null;
    data.scheduledDate = sd && !Number.isNaN(sd.getTime()) ? sd : null;
  }
  if (d.isRefresh !== undefined) data.isRefresh = d.isRefresh;
  if (d.publishedUrl !== undefined) data.publishedUrl = d.publishedUrl;
  if (d.promptUsed !== undefined) data.promptUsed = d.promptUsed;
  if (d.modelUsed !== undefined) data.modelUsed = d.modelUsed;
  if (d.maxTokensSent !== undefined) data.maxTokensSent = d.maxTokensSent;
  if (d.templateId !== undefined) {
    data.template = d.templateId ? { connect: { id: d.templateId } } : { disconnect: true };
  }
  if (d.clientTemplateId !== undefined) {
    data.clientTemplate = d.clientTemplateId
      ? { connect: { id: d.clientTemplateId } }
      : { disconnect: true };
  }
  if (d.formFieldValues !== undefined) data.formFieldValues = d.formFieldValues as Prisma.InputJsonValue;
  if (d.gdocUrl !== undefined) data.gdocUrl = d.gdocUrl;
  if (d.assignedToId !== undefined) {
    data.assignedTo = d.assignedToId ? { connect: { id: d.assignedToId } } : { disconnect: true };
  }

  let resolvedJson: unknown = existing.contentJson;
  let resolvedHtml: string | null = existing.contentHtml ?? null;
  const resolvedPrompt = d.promptUsed !== undefined ? d.promptUsed : existing.promptUsed;
  if (contentJsonProvided) {
    resolvedJson = d.contentJson;
  }
  if (contentHtmlProvided) {
    resolvedHtml = d.contentHtml ?? null;
  }

  let jsonValue: Prisma.InputJsonValue | null = null;
  if (contentSave) {
    if (resolvedJson != null && typeof resolvedJson === "object") {
      jsonValue = JSON.parse(JSON.stringify(resolvedJson)) as Prisma.InputJsonValue;
    } else if (resolvedHtml?.trim()) {
      jsonValue = JSON.parse(JSON.stringify(htmlToTipTapJson(resolvedHtml))) as Prisma.InputJsonValue;
    }
    const htmlForVersion = resolvedHtml ?? "";
    if (jsonValue != null) {
      data.contentJson = jsonValue;
      data.contentHtml = htmlForVersion;
    }

    const prevJ = JSON.stringify(existing.contentJson ?? null);
    const nextJ = JSON.stringify(jsonValue ?? null);
    const prevH = existing.contentHtml ?? "";
    const nextH = htmlForVersion;
    const snapshotChanged = prevJ !== nextJ || prevH !== nextH;

    if (snapshotChanged && jsonValue != null) {
      const snapshotJson = jsonValue;
      const updated = await prisma.$transaction(async (tx) => {
        await createContentVersionRecord(tx, {
          contentPieceId: pId.data,
          contentJson: snapshotJson,
          contentHtml: htmlForVersion,
          promptUsed: resolvedPrompt ?? null,
          editedBy: auth.userId,
          changeNote: d.changeNote ?? null,
        });
        return tx.contentPiece.update({
          where: { id: pId.data },
          data,
        });
      });
      return NextResponse.json(updated);
    }
  }

  const updated = await prisma.contentPiece.update({
    where: { id: pId.data },
    data,
  });

  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  const res = await prisma.contentPiece.deleteMany({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (res.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 200 });
}
