import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { estimateCostUsd, logTokenUsage } from "@/lib/tokenTracker";
import { HAIKU } from "@/lib/modelRouter";
import { applySectionReplacement, extractTargetSection } from "@/lib/sectionExtractor";
import { uuidParamSchema } from "@/lib/validations/client";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

const bodySchema = z.object({
  request: z.string().min(1),
});

const SYSTEM = `You are a content editor.

RULES:
- Edit ONLY the provided section HTML.
- Preserve existing tone, style, and voice.
- Do not add or remove sections outside the provided section.
- Return ONLY the complete edited section HTML.
- Do not include commentary, labels, markdown fences, or explanations.`;

function getAnthropic(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not configured");
  return new Anthropic({ apiKey: key });
}

function extractText(response: Anthropic.Messages.Message): string {
  const parts: string[] = [];
  for (const b of response.content ?? []) {
    if (b.type === "text" && "text" in b) parts.push(b.text);
  }
  return parts.join("\n").trim();
}

function looksLikeHtml(s: string): boolean {
  return /<\w+[\s>]/.test(s) && /<\/\w+>/.test(s);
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

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
  }

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pId.data, clientId: clientId.data },
  });
  if (!piece?.contentHtml?.trim()) {
    return NextResponse.json({ error: "Content must exist before requesting changes" }, { status: 400 });
  }

  const pending = await prisma.changeRequest.create({
    data: {
      contentPieceId: piece.id,
      userId: auth.userId,
      request: parsed.data.request,
      status: "PENDING",
    },
  });

  const extraction = await extractTargetSection(piece.contentHtml, parsed.data.request);
  const target = extraction?.targetSectionHtml?.trim() ? extraction : null;
  const sectionIdentifier = target?.sectionIdentifier ?? "full";
  const contextBefore = target?.contextBefore ?? null;
  const contextAfter = target?.contextAfter ?? null;

  const userMsg = target
    ? `Writer's request: "${parsed.data.request}"

Section to edit (this section appears after "${contextBefore ?? "START"}" and before "${contextAfter ?? "END"}" in the document):

${target.targetSectionHtml}`
    : `Writer's request: "${parsed.data.request}"

Section extraction was not possible for this request. Edit the content as surgically as possible and return ONLY the edited HTML (full document). Do not include commentary.

${piece.contentHtml}`;

  try {
    const anthropic = getAnthropic();
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: 4096,
      system: SYSTEM,
      messages: [{ role: "user", content: userMsg }],
    });

    const text = extractText(response);
    const inputTokens = response.usage?.input_tokens ?? 0;
    const outputTokens = response.usage?.output_tokens ?? 0;
    const totalTokens = inputTokens + outputTokens;
    const costEstimate = estimateCostUsd(HAIKU, inputTokens, outputTokens);

    await logTokenUsage({
      clientId: clientId.data,
      contentPieceId: piece.id,
      userId: auth.userId,
      model: HAIKU,
      inputTokens,
      outputTokens,
      maxTokensSent: 4096,
      purpose: "content_edit",
    });

    const editedSectionHtml = text.trim();
    if (!editedSectionHtml || (!looksLikeHtml(editedSectionHtml) && target)) {
      await prisma.changeRequest.delete({ where: { id: pending.id } }).catch(() => {});
      return NextResponse.json({ error: "Editor returned invalid HTML", raw: text.slice(0, 500) }, { status: 422 });
    }

    const updatedHtml = target
      ? applySectionReplacement(piece.contentHtml, { start: target.start, end: target.end }, editedSectionHtml)
      : editedSectionHtml;

    await prisma.changeRequest.update({
      where: { id: pending.id },
      data: {
        sectionEdited: sectionIdentifier,
        status: "APPLIED",
      },
    });

    return NextResponse.json({
      changeRequestId: pending.id,
      sectionEdited: sectionIdentifier,
      editedContent: editedSectionHtml,
      updatedHtml,
      changeSummary: target ? `Edited "${sectionIdentifier}"` : "Edited content",
      usedSectionExtraction: Boolean(target),
      tokenUsage: {
        inputTokens,
        outputTokens,
        totalTokens,
        costEstimate,
      },
    });
  } catch (e) {
    await prisma.changeRequest.delete({ where: { id: pending.id } }).catch(() => {});
    const msg = e instanceof Error ? e.message : "Edit failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
