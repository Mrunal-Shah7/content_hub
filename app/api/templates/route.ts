import { BlogSubtype, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findDefaultTemplate } from "@/lib/promptAssembler";
import { createGlobalTemplateSchema, listTemplatesQuerySchema } from "@/lib/validations/template";

function parseListQuery(request: Request) {
  const sp = new URL(request.url).searchParams;
  const raw = {
    contentType: sp.get("contentType") ?? undefined,
    blogSubtype: sp.get("blogSubtype") ?? undefined,
    pageType: sp.get("pageType") ?? undefined,
  };
  return listTemplatesQuerySchema.safeParse(raw);
}

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const parsed = parseListQuery(request);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { contentType, blogSubtype, pageType } = parsed.data;
  const where: Prisma.TemplateWhereInput = {};
  if (contentType) where.contentType = contentType;
  if (blogSubtype === "GENERIC") where.blogSubtype = null;
  else if (blogSubtype) where.blogSubtype = blogSubtype as BlogSubtype;
  if (pageType === "GENERIC") where.pageType = null;
  else if (pageType) where.pageType = pageType;

  const templates = await prisma.template.findMany({
    where,
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  return NextResponse.json(templates);
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createGlobalTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const d = parsed.data;
  let systemPrompt = d.systemPrompt?.trim() ?? "";
  let userPrompt = d.userPrompt?.trim() ?? "";
  if (!systemPrompt || !userPrompt) {
    const def = await findDefaultTemplate(d.contentType, d.blogSubtype ?? null, d.pageType ?? null);
    if (!def) {
      return NextResponse.json({ error: "No default template to copy prompts from" }, { status: 400 });
    }
    systemPrompt = def.systemPrompt;
    userPrompt = def.userPrompt;
  }

  const template = await prisma.template.create({
    data: {
      name: d.name,
      description: d.description ?? null,
      contentType: d.contentType,
      blogSubtype: d.blogSubtype ?? null,
      pageType: d.pageType ?? null,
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
          ? undefined
          : d.pageSections === null
            ? Prisma.DbNull
            : (d.pageSections as Prisma.InputJsonValue),
      promptInstructions: d.promptInstructions ?? null,
      isDefault: false,
      createdBy: auth.userId,
    },
  });

  return NextResponse.json(template);
}
