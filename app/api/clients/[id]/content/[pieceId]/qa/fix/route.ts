import { ContentType } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generateContent } from "@/lib/contentGenerator";
import { finalizePieceWithQA, tokenSummaryFromGenerationUsage } from "@/lib/generationQa";
import { persistGeneratedDraft } from "@/lib/contentVersion";
import { extractMetaFromContent } from "@/lib/metaParse";
import { getMaxTokensDefault, SONNET } from "@/lib/modelRouter";
import { QA_FIX_SYSTEM, buildQAFixUserPrompt } from "@/lib/qaFixPrompt";
import { getQAProfile } from "@/lib/qaValidator";
import type { QAResult } from "@/types";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

function isQAResult(o: unknown): o is QAResult {
  return Boolean(o && typeof o === "object" && typeof (o as QAResult).word_count === "number");
}

function stripAiHtmlFences(s: string): string {
  let t = s.trim();
  if (t.startsWith("```")) {
    t = t.replace(/^```(?:html)?\s*/i, "");
    const c = t.lastIndexOf("```");
    if (c !== -1) t = t.slice(0, c);
  }
  return t.trim();
}

export async function POST(_request: Request, context: RouteContext) {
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
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const html = piece.contentHtml?.trim() ?? "";
  if (!html) {
    return NextResponse.json({ error: "No content to fix" }, { status: 400 });
  }

  const qa = piece.qaNotes;
  if (!isQAResult(qa)) {
    return NextResponse.json({ error: "Run QA first — no QA results to fix from" }, { status: 400 });
  }

  if (qa.overall_pass) {
    return NextResponse.json({ error: "QA already passed — nothing to auto-fix" }, { status: 400 });
  }

  const profile = getQAProfile(piece.type);
  const htmlForPrompt = html.length > 120_000 ? `${html.slice(0, 120_000)}\n<!-- truncated -->` : html;

  const userPrompt = buildQAFixUserPrompt({
    qa,
    profile,
    contentType: piece.type,
    primaryKeyword: piece.primaryKeyword,
    wordCountTarget: piece.wordCountTarget,
    metaTitle: piece.metaTitle,
    metaDescription: piece.metaDescription,
    contentHtml: htmlForPrompt,
  });

  const wc = piece.wordCountTarget ?? 0;
  const maxTokens =
    piece.type === ContentType.BLOG && wc >= 2000
      ? 16_384
      : Math.max(4096, piece.maxTokensSent ?? 0, getMaxTokensDefault(piece.type));

  let body: unknown = {};
  try {
    body = await _request.json();
  } catch {
    /* optional body */
  }
  const previewOnly = Boolean(
    body &&
      typeof body === "object" &&
      "preview" in (body as Record<string, unknown>) &&
      (body as { preview?: unknown }).preview === true,
  );

  if (previewOnly) {
    return NextResponse.json({
      systemPrompt: QA_FIX_SYSTEM,
      userPrompt,
      maxTokens,
      model: SONNET,
    });
  }

  let out: Awaited<ReturnType<typeof generateContent>>;
  try {
    out = await generateContent({
      systemPrompt: QA_FIX_SYSTEM,
      userPrompt,
      model: SONNET,
      maxTokens,
      clientId: clientId.data,
      userId: auth.userId,
      contentPieceId: piece.id,
      purpose: "qa_autofix",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Fix failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const cleaned = stripAiHtmlFences(out.content);
  const { main, metaTitle, metaDescription } = extractMetaFromContent(cleaned);
  const mainHtml = main.trim();
  if (!mainHtml || !/<[a-z][\s\S]*>/i.test(mainHtml)) {
    return NextResponse.json(
      { error: "Model did not return usable HTML — try again or edit manually" },
      { status: 502 },
    );
  }

  const fixPromptSummary = `QA auto-fix (${piece.type}) — issues from last QA run`;

  await persistGeneratedDraft(prisma, {
    pieceId: piece.id,
    contentHtml: mainHtml,
    metaTitle: metaTitle ?? piece.metaTitle ?? null,
    metaDescription: metaDescription ?? piece.metaDescription ?? null,
    promptUsed: fixPromptSummary,
    modelUsed: out.model,
    maxTokens,
    userId: auth.userId,
    changeNote: "QA auto-fix (AI)",
  });

  const { piece: updated, qa: newQa, tokenUsage } = await finalizePieceWithQA({
    pieceId: piece.id,
    contentHtml: mainHtml,
    metaTitle: (metaTitle ?? piece.metaTitle) ?? null,
    metaDescription: (metaDescription ?? piece.metaDescription) ?? null,
    primaryKeyword: piece.primaryKeyword,
    wordCountTarget: piece.wordCountTarget,
    contentType: piece.type,
    clientId: clientId.data,
    userId: auth.userId,
    generationUsage: tokenSummaryFromGenerationUsage(out),
  });

  return NextResponse.json({
    contentPiece: updated,
    qa: newQa,
    tokenUsage,
  });
}
