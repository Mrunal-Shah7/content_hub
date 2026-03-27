import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { updateGlobalTemplateSchema } from "@/lib/validations/template";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid template id" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const template = await prisma.template.findUnique({ where: { id: idParsed.data } });
  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  return NextResponse.json(template);
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid template id" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.template.findUnique({ where: { id: idParsed.data } });
  if (!existing) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateGlobalTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const d =
    auth.role === "WRITER"
      ? { ...parsed.data, systemPrompt: undefined, userPrompt: undefined }
      : parsed.data;
  if (existing.isDefault) {
    if (d.contentType !== undefined && d.contentType !== existing.contentType) {
      return NextResponse.json(
        { error: "System default templates cannot change content type" },
        { status: 400 },
      );
    }
    if (d.blogSubtype !== undefined && d.blogSubtype !== existing.blogSubtype) {
      return NextResponse.json(
        { error: "System default templates cannot change blog subtype" },
        { status: 400 },
      );
    }
    if (d.pageType !== undefined && d.pageType !== existing.pageType) {
      return NextResponse.json(
        { error: "System default templates cannot change page type" },
        { status: 400 },
      );
    }
  }

  const data: Prisma.TemplateUpdateInput = {};
  if (d.name !== undefined) data.name = d.name;
  if (d.description !== undefined) data.description = d.description;
  if (d.contentType !== undefined && !existing.isDefault) data.contentType = d.contentType;
  if (d.blogSubtype !== undefined && !existing.isDefault) data.blogSubtype = d.blogSubtype;
  if (d.pageType !== undefined && !existing.isDefault) data.pageType = d.pageType;
  if (d.systemPrompt !== undefined) data.systemPrompt = d.systemPrompt;
  if (d.userPrompt !== undefined) data.userPrompt = d.userPrompt;
  if (d.hTagStructure !== undefined) {
    data.hTagStructure =
      d.hTagStructure === null ? Prisma.DbNull : (d.hTagStructure as Prisma.InputJsonValue);
  }
  if (d.pageSections !== undefined) {
    data.pageSections =
      d.pageSections === null ? Prisma.DbNull : (d.pageSections as Prisma.InputJsonValue);
  }
  if (d.promptInstructions !== undefined) data.promptInstructions = d.promptInstructions;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const template = await prisma.template.update({
    where: { id: idParsed.data },
    data,
  });

  return NextResponse.json(template);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid template id" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.template.findUnique({ where: { id: idParsed.data } });
  if (!existing) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }
  if (existing.isDefault) {
    return NextResponse.json({ error: "System default templates cannot be deleted" }, { status: 403 });
  }

  await prisma.template.delete({ where: { id: idParsed.data } });
  return NextResponse.json({ message: "Template deleted" });
}
