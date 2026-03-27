import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";
import { updateClientTemplateSchema } from "@/lib/validations/template";

type RouteContext = { params: Promise<{ id: string; ctId: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const { id, ctId } = await context.params;
  const clientIdParsed = uuidParamSchema.safeParse(id);
  const ctIdParsed = uuidParamSchema.safeParse(ctId);
  if (!clientIdParsed.success || !ctIdParsed.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientIdParsed.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.clientTemplate.findFirst({
    where: { id: ctIdParsed.data, clientId: clientIdParsed.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Client template not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateClientTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const data: Prisma.ClientTemplateUpdateInput = {};
  if (d.name !== undefined) data.name = d.name;
  if (auth.role !== "WRITER" && d.systemPrompt !== undefined) data.systemPrompt = d.systemPrompt;
  if (auth.role !== "WRITER" && d.userPrompt !== undefined) data.userPrompt = d.userPrompt;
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

  const row = await prisma.clientTemplate.update({
    where: { id: ctIdParsed.data },
    data,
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

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, ctId } = await context.params;
  const clientIdParsed = uuidParamSchema.safeParse(id);
  const ctIdParsed = uuidParamSchema.safeParse(ctId);
  if (!clientIdParsed.success || !ctIdParsed.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, clientIdParsed.data);
  if (auth instanceof NextResponse) return auth;

  const existing = await prisma.clientTemplate.findFirst({
    where: { id: ctIdParsed.data, clientId: clientIdParsed.data },
  });
  if (!existing) {
    return NextResponse.json({ error: "Client template not found" }, { status: 404 });
  }

  await prisma.clientTemplate.delete({ where: { id: ctIdParsed.data } });
  return NextResponse.json({ message: "Client template deleted" });
}
