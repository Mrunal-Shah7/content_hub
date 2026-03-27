import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assemblePrompt } from "@/lib/promptAssembler";
import { refreshPreviewPromptBodySchema } from "@/lib/validations/refresh";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

function join(arr: string[]): string {
  return arr.length ? arr.join("; ") : "None";
}

export async function POST(request: Request, context: RouteContext) {
  const { id, pieceId } = await context.params;
  const clientId = uuidParamSchema.safeParse(id);
  const pId = uuidParamSchema.safeParse(pieceId);
  if (!clientId.success || !pId.success) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const auth = await requireClientAccess(undefined, clientId.data);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = refreshPreviewPromptBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
    select: {
      id: true,
      type: true,
      blogSubtype: true,
      pageType: true,
      formFieldValues: true,
      contentHtml: true,
      wordCountTarget: true,
      templateId: true,
      clientTemplateId: true,
    },
  });
  if (!piece) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const systemBase = await assemblePrompt({
    clientId: clientId.data,
    contentType: piece.type,
    blogSubtype: piece.blogSubtype,
    pageType: piece.pageType,
    templateId: parsed.data.templateId ?? piece.templateId ?? null,
    clientTemplateId: parsed.data.clientTemplateId ?? piece.clientTemplateId ?? null,
    formFieldValues: (piece.formFieldValues as Record<string, unknown>) ?? {},
    wordCountTarget: piece.wordCountTarget ?? undefined,
  });

  const g = parsed.data.gapAnalysis;
  const userPrompt = `Update this existing published content based on the gap analysis below.

IMPORTANT RULES:
- DO NOT rewrite sections that are already working well
- Only update, add, or remove what the gap analysis recommends
- Preserve the existing tone, style, and voice
- Update any outdated statistics to current figures
- Fix keyword placement issues if flagged
- Maintain or improve the H-tag structure

Gap Analysis:
- Issues: ${join(g.content_issues)}
- Add: ${join(g.recommended_additions)}
- Remove: ${join(g.recommended_removals)}
- Target word count: ${g.new_word_count_target}
- Refresh angle: ${g.refresh_angle}
- Outdated stats to update: ${join(g.outdated_stats)}
- Structural fixes: ${join(g.structural_issues)}

Original content:
${piece.contentHtml ?? ""}

End with:
[REFRESH_SUMMARY]: (2-3 sentences describing what was changed)
[META_TITLE]: (updated 50-60 char meta title)
[META_DESCRIPTION]: (updated 150-160 char meta description)
[LABEL]: REFRESHED ${new Date().toISOString().slice(0, 10)}`;

  return NextResponse.json({
    systemPrompt: systemBase.systemPrompt,
    userPrompt,
    model: "claude-sonnet-4-6",
    maxTokensDefault: 4096,
  });
}
