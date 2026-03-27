import { BlogSubtype, ContentType, PageType, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDefaultFormFields } from "@/lib/defaultFormFields";
import { formFieldsQuerySchema, putFormFieldsBodySchema } from "@/lib/validations/formFields";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; type: string }> };

function parseContentType(raw: string): ContentType | null {
  if (Object.values(ContentType).includes(raw as ContentType)) {
    return raw as ContentType;
  }
  return null;
}

export async function GET(request: Request, context: RouteContext) {
  const { id, type: typeParam } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const contentType = parseContentType(typeParam);
  if (!contentType) {
    return NextResponse.json({ error: "Invalid content type" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = formFieldsQuerySchema.safeParse({
    blogSubtype: sp.get("blogSubtype") ?? undefined,
    pageType: sp.get("pageType") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const blogSubtype = q.data.blogSubtype ?? null;
  const pageType = q.data.pageType ?? null;

  const row = await prisma.formFieldConfig.findFirst({
    where: {
      clientId: idParsed.data,
      contentType,
      blogSubtype,
      pageType,
    },
  });

  if (row) {
    return NextResponse.json({
      fields: row.fields as unknown[],
      isCustom: true,
      id: row.id,
    });
  }

  const defaults = getDefaultFormFields(contentType, blogSubtype as BlogSubtype | null, pageType as PageType | null);
  return NextResponse.json({
    fields: defaults,
    isCustom: false,
    id: null,
  });
}

export async function PUT(request: Request, context: RouteContext) {
  const { id, type: typeParam } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const contentType = parseContentType(typeParam);
  if (!contentType) {
    return NextResponse.json({ error: "Invalid content type" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = putFormFieldsBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const { fields, blogSubtype, pageType } = parsed.data;
  const bs = blogSubtype ?? null;
  const pt = pageType ?? null;

  const existing = await prisma.formFieldConfig.findFirst({
    where: {
      clientId: idParsed.data,
      contentType,
      blogSubtype: bs,
      pageType: pt,
    },
  });

  const saved = existing
    ? await prisma.formFieldConfig.update({
        where: { id: existing.id },
        data: { fields: fields as Prisma.InputJsonValue },
      })
    : await prisma.formFieldConfig.create({
        data: {
          clientId: idParsed.data,
          contentType,
          blogSubtype: bs,
          pageType: pt,
          fields: fields as Prisma.InputJsonValue,
          createdBy: auth.userId,
        },
      });

  return NextResponse.json(saved);
}

export async function DELETE(request: Request, context: RouteContext) {
  const { id, type: typeParam } = await context.params;
  const idParsed = uuidParamSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const contentType = parseContentType(typeParam);
  if (!contentType) {
    return NextResponse.json({ error: "Invalid content type" }, { status: 400 });
  }

  const auth = await requireClientAccess(undefined, idParsed.data);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const q = formFieldsQuerySchema.safeParse({
    blogSubtype: sp.get("blogSubtype") ?? undefined,
    pageType: sp.get("pageType") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json({ error: "Invalid query", details: q.error.flatten() }, { status: 400 });
  }

  const blogSubtype = q.data.blogSubtype ?? null;
  const pageType = q.data.pageType ?? null;

  await prisma.formFieldConfig.deleteMany({
    where: {
      clientId: idParsed.data,
      contentType,
      blogSubtype,
      pageType,
    },
  });

  return new NextResponse(null, { status: 200 });
}
