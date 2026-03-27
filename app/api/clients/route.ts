import { NextResponse } from "next/server";
import { extractBrandVoice } from "@/lib/brandVoiceExtractor";
import { prisma } from "@/lib/db";
import { scrapeUrls } from "@/lib/scraper";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { createClientSchema } from "@/lib/validations/client";

export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  const clients =
    auth.role === "ADMIN"
      ? await prisma.client.findMany({
          select: {
            id: true,
            name: true,
            websiteUrl: true,
            industry: true,
            targetAudience: true,
            brandVoice: true,
            businessContext: true,
            createdAt: true,
          },
          orderBy: { name: "asc" },
        })
      : await prisma.client.findMany({
          where: {
            clientWriters: { some: { userId: auth.userId } },
          },
          select: {
            id: true,
            name: true,
            websiteUrl: true,
            industry: true,
            targetAudience: true,
            brandVoice: true,
            businessContext: true,
            createdAt: true,
          },
          orderBy: { name: "asc" },
        });

  const out = clients.map((c) => ({
    id: c.id,
    name: c.name,
    websiteUrl: c.websiteUrl,
    industry: c.industry,
    targetAudience: c.targetAudience,
    createdAt: c.createdAt,
    hasBrandVoice: Boolean(c.brandVoice),
    hasBusinessContext: Boolean(c.businessContext),
  }));

  return NextResponse.json(out);
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createClientSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({
      path: i.path.map((p) => (typeof p === "number" ? p : String(p))),
      message: i.message,
    }));
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten(),
        issues,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;

  const client = await prisma.client.create({
    data: {
      name: data.name,
      websiteUrl: data.websiteUrl,
      competitorUrls: data.competitorUrls ?? [],
      industry: data.industry ?? null,
      targetAudience: data.targetAudience ?? null,
      contentRules: data.contentRules ?? null,
      scrapeUrls: data.scrapeUrls,
    },
  });

  let brandVoiceExtractionError: string | undefined;
  if (data.generateBrandVoiceNow) {
    try {
      const scraped = await scrapeUrls(data.scrapeUrls);
      const { brandVoice: bv, usage } = await extractBrandVoice(client.name, client.websiteUrl, scraped);

      await prisma.client.update({
        where: { id: client.id },
        data: {
          brandVoice: bv as object,
          industry: client.industry ?? bv.industry,
          targetAudience: client.targetAudience ?? bv.target_audience,
          brandVoiceInputTokens: usage.inputTokens,
          brandVoiceOutputTokens: usage.outputTokens,
          brandVoiceExtractionModel: usage.model,
          brandVoiceExtractedAt: new Date(),
        },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      brandVoiceExtractionError =
        "Client created but brand voice extraction failed. You can retry from the Brand Voice page. " +
        `(${msg})`;
    }
  }

  const full = await prisma.client.findUnique({ where: { id: client.id } });
  if (!full) {
    return NextResponse.json({ error: "Client not found after create" }, { status: 500 });
  }

  return NextResponse.json({
    ...full,
    brandVoiceExtractionError,
  });
}
