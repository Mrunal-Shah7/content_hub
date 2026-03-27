import { BlogSubtype, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import {
  createClientTemplateSchema,
  listClientTemplatesQuerySchema,
} from "@/lib/validations/template";

type RouteContext = { params: Promise<{ id: string }> };

function parseListQuery(request: Request) {
  const sp = new URL(request.url).searchParams;
  const raw = {
    contentType: sp.get("contentType") ?? undefined,
    blogSubtype: sp.get("blogSubtype") ?? undefined,
    pageType: sp.get("pageType") ?? undefined,
  };
  return listClientTemplatesQuerySchema.safeParse(raw);
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const q = parseListQuery(request);
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const { contentType, blogSubtype, pageType } = q.data;
  const templateFilter: Prisma.TemplateWhereInput = {};
  if (contentType) templateFilter.contentType = contentType;
  if (blogSubtype === "GENERIC") templateFilter.blogSubtype = null;
  else if (blogSubtype) templateFilter.blogSubtype = blogSubtype as BlogSubtype;
  if (pageType === "GENERIC") templateFilter.pageType = null;
  else if (pageType) templateFilter.pageType = pageType;

  const rows = await prisma.clientTemplate.findMany({
    where: {
      clientId: idParsed.data,
      ...(Object.keys(templateFilter).length > 0 ? { template: templateFilter } : {}),
    },
    include: {
      template: {
        select: {
          id: true,
          name: true,
          contentType: true,
          blogSubtype: true,
          pageType: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const out = rows.map((r) => ({
    id: r.id,
    clientId: r.clientId,
    templateId: r.templateId,
    name: r.name,
    systemPrompt: r.systemPrompt,
    userPrompt: r.userPrompt,
    hTagStructure: r.hTagStructure,
    pageSections: r.pageSections,
    promptInstructions: r.promptInstructions,
    createdBy: r.createdBy,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    parentTemplate: r.template,
  }));

  return NextResponse.json(out);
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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createClientTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const parent = await prisma.template.findUnique({ where: { id: d.templateId } });
  if (!parent) {
    return NextResponse.json({ error: "Parent template not found" }, { status: 400 });
  }

  const inheritPrompts =
    auth.role === "WRITER" || !d.systemPrompt?.trim() || !d.userPrompt?.trim();
  const systemPrompt = inheritPrompts ? parent.systemPrompt : d.systemPrompt!.trim();
  const userPrompt = inheritPrompts ? parent.userPrompt : d.userPrompt!.trim();

  const row = await prisma.clientTemplate.create({
    data: {
      clientId: idParsed.data,
      templateId: d.templateId,
      name: d.name,
      systemPrompt,
      userPrompt,
      hTagStructure:
        d.hTagStructure === undefined
          ? undefined
          : d.hTagStructure === null
            ? Prisma.DbNull
            : (d.hTagStructure as Prisma.InputJsonValue),
      pageSections:
        d.pageSections === undefined
          ? (parent.pageSections as Prisma.InputJsonValue | null | undefined)
          : d.pageSections === null
            ? Prisma.DbNull
            : (d.pageSections as Prisma.InputJsonValue),
      promptInstructions: d.promptInstructions ?? null,
      createdBy: auth.userId,
    },
    include: {
      template: {
        select: {
          id: true,
          name: true,
          contentType: true,
          blogSubtype: true,
          pageType: true,
        },
      },
    },
  });

  return NextResponse.json({
    id: row.id,
    clientId: row.clientId,
    templateId: row.templateId,
    name: row.name,
    systemPrompt: row.systemPrompt,
    userPrompt: row.userPrompt,
    hTagStructure: row.hTagStructure,
    pageSections: row.pageSections,
    promptInstructions: row.promptInstructions,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    parentTemplate: row.template,
  });
}
