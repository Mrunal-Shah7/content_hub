import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { assemblePrompt } from "@/lib/promptAssembler";
import { contentBriefBodySchema } from "@/lib/validations/content";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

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
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = contentBriefBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  try {
    const assembled = await assemblePrompt({
      clientId: idParsed.data,
      contentType: d.contentType,
      blogSubtype: d.blogSubtype ?? null,
      pageType: d.pageType ?? null,
      pageSections: d.pageSections ?? null,
      templateId: d.templateId ?? null,
      clientTemplateId: d.clientTemplateId ?? null,
      formFieldValues: d.formFieldValues,
      wordCountTarget: d.wordCountTarget ?? undefined,
    });
    return NextResponse.json(assembled);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Assembly failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
