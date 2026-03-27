import { PrismaClient, Prisma } from "@prisma/client";
import { processClaudeOutput } from "@/lib/contentProcessor";
import { htmlToTipTapJson } from "@/lib/htmlToTiptap";

const prisma = new PrismaClient();

function looksLikeHtml(input: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(input);
}

async function main() {
  const rows = await prisma.contentPiece.findMany({
    where: {
      OR: [{ contentJson: Prisma.DbNull }, { contentJson: null }, { contentHtml: null }],
    },
    select: {
      id: true,
      contentHtml: true,
      contentJson: true,
      metaTitle: true,
      metaDescription: true,
    },
    orderBy: { createdAt: "asc" },
  });

  let processed = 0;
  let skipped = 0;
  let errored = 0;

  for (const piece of rows) {
    const raw = piece.contentHtml?.trim() ?? "";
    if (!raw) {
      skipped += 1;
      continue;
    }

    try {
      if (looksLikeHtml(raw)) {
        const json = htmlToTipTapJson(raw);
        const jsonValue = JSON.parse(JSON.stringify(json)) as Prisma.InputJsonValue;
        await prisma.contentPiece.update({
          where: { id: piece.id },
          data: {
            contentHtml: raw,
            contentJson: jsonValue,
          },
        });
      } else {
        const out = await processClaudeOutput(raw);
        const jsonValue = JSON.parse(JSON.stringify(out.contentJson)) as Prisma.InputJsonValue;
        await prisma.contentPiece.update({
          where: { id: piece.id },
          data: {
            contentHtml: out.contentHtml,
            contentJson: jsonValue,
            metaTitle: out.metaTitle ?? piece.metaTitle,
            metaDescription: out.metaDescription ?? piece.metaDescription,
          },
        });
      }
      processed += 1;
      if (processed % 25 === 0) {
        console.log(`Processed ${processed}/${rows.length}... (skipped ${skipped}, errored ${errored})`);
      }
    } catch (e) {
      errored += 1;
      console.error(`Failed piece ${piece.id}`, e);
    }
  }

  console.log(`Done. Processed: ${processed}, skipped: ${skipped}, errored: ${errored}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

