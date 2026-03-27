import type { Prisma, PrismaClient } from "@prisma/client";
import { htmlToTipTapJson } from "@/lib/htmlToTiptap";

type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use"
>;

export async function nextVersionNumber(tx: Tx, contentPieceId: string): Promise<number> {
  const agg = await tx.contentVersion.aggregate({
    where: { contentPieceId },
    _max: { versionNumber: true },
  });
  return (agg._max.versionNumber ?? 0) + 1;
}

export async function createContentVersionRecord(
  tx: Tx,
  params: {
    contentPieceId: string;
    contentJson: Prisma.InputJsonValue;
    contentHtml: string;
    promptUsed?: string | null;
    editedBy: string;
    changeNote?: string | null;
  },
) {
  const versionNumber = await nextVersionNumber(tx, params.contentPieceId);
  return tx.contentVersion.create({
    data: {
      contentPieceId: params.contentPieceId,
      versionNumber,
      contentJson: params.contentJson,
      contentHtml: params.contentHtml,
      promptUsed: params.promptUsed ?? null,
      editedBy: params.editedBy,
      changeNote: params.changeNote ?? null,
    },
  });
}

/** After AI generation: store HTML + TipTap JSON and create a version snapshot. */
export async function persistGeneratedDraft(
  prismaClient: PrismaClient,
  params: {
    pieceId: string;
    contentHtml: string;
    contentJson?: Prisma.InputJsonValue | null;
    metaTitle?: string | null;
    metaDescription?: string | null;
    systemPromptUsed: string;
    promptUsed: string;
    modelUsed: string;
    maxTokens: number;
    userId: string;
    changeNote: string;
  },
) {
  const contentJson = params.contentJson ?? htmlToTipTapJson(params.contentHtml);
  const jsonValue =
    contentJson && typeof contentJson === "object"
      ? (JSON.parse(JSON.stringify(contentJson)) as Prisma.InputJsonValue)
      : (JSON.parse(JSON.stringify(htmlToTipTapJson(params.contentHtml))) as Prisma.InputJsonValue);

  return prismaClient.$transaction(async (tx) => {
    const updated = await tx.contentPiece.update({
      where: { id: params.pieceId },
      data: {
        contentHtml: params.contentHtml,
        contentJson: jsonValue,
        metaTitle: params.metaTitle ?? undefined,
        metaDescription: params.metaDescription ?? undefined,
        systemPromptUsed: params.systemPromptUsed,
        promptUsed: params.promptUsed,
        modelUsed: params.modelUsed,
        maxTokensSent: params.maxTokens,
        status: "DRAFT",
      },
    });
    await createContentVersionRecord(tx, {
      contentPieceId: params.pieceId,
      contentJson: jsonValue,
      contentHtml: params.contentHtml,
      promptUsed: params.promptUsed,
      editedBy: params.userId,
      changeNote: params.changeNote,
    });
    return updated;
  });
}
