import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string; pieceId: string }> };

function safeFilename(input: string | null | undefined): string {
  const base = (input ?? "").trim() || "content";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"/\\|?*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || "content";
}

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
    select: { id: true, title: true, contentHtml: true },
  });
  if (!piece) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!piece.contentHtml?.trim()) {
    return NextResponse.json({ error: "No content to export" }, { status: 400 });
  }

  // html-to-docx expects a full HTML document for best results.
  const htmlDoc = `<!doctype html><html><head><meta charset="utf-8" /></head><body>${piece.contentHtml}</body></html>`;

  const mod = await import("html-to-docx");
  const htmlToDocx = (mod as unknown as { default?: unknown }).default ?? (mod as unknown);
  if (typeof htmlToDocx !== "function") {
    return NextResponse.json({ error: "DOCX exporter not available" }, { status: 500 });
  }

  const buf = (await (htmlToDocx as (html: string) => Promise<Buffer>)(htmlDoc)) as Buffer;
  const filename = `${safeFilename(piece.title)}.docx`;

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

