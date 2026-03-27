import { NextResponse } from "next/server";
import { extractBrandVoice } from "@/lib/brandVoiceExtractor";
import { prisma } from "@/lib/db";
import { scrapeUrls } from "@/lib/scraper";
import { requireClientAccess } from "@/lib/auth";
import { extractBrandVoiceBodySchema, uuidParamSchema } from "@/lib/validations/client";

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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = extractBrandVoiceBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const urls = parsed.data.urls;

  const existing = await prisma.client.findUnique({ where: { id: idParsed.data } });
  if (!existing) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
  const isFirstBrandVoice = !existing.brandVoiceExtractedAt;
  const needsBusinessContext = !existing.businessContext;

  try {
    const scraped = await scrapeUrls(urls);
    const { brandVoice: bv, usage } = await extractBrandVoice(existing.name, existing.websiteUrl, scraped);

    await prisma.client.update({
      where: { id: idParsed.data },
      data: {
        scrapeUrls: urls,
        brandVoice: bv as object,
        industry: bv.industry,
        targetAudience: bv.target_audience,
        brandVoiceInputTokens: usage.inputTokens,
        brandVoiceOutputTokens: usage.outputTokens,
        brandVoiceExtractionModel: usage.model,
        brandVoiceExtractedAt: new Date(),
      },
    });

    return NextResponse.json({
      brandVoice: bv,
      redirectToBusinessContext: isFirstBrandVoice && needsBusinessContext,
      anthropicUsage: {
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        totalTokens: usage.totalTokens,
        model: usage.model,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Extraction failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
