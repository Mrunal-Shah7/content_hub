import { z } from "zod";
import { businessContextSchema } from "@/lib/validations/businessContext";

const urlString = z.string().url("Must be a valid URL");

export const createClientSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    websiteUrl: urlString,
    competitorUrls: z.array(urlString).optional().default([]),
    industry: z.string().optional(),
    targetAudience: z.string().optional(),
    contentRules: z.string().optional(),
    scrapeUrls: z.array(urlString).default([]),
    /** When true, scrape URLs and run Anthropic extraction immediately (requires at least one scrape URL). */
    generateBrandVoiceNow: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.generateBrandVoiceNow && data.scrapeUrls.length < 1) {
      ctx.addIssue({
        code: "custom",
        message: "Add at least one URL to scrape when generating brand voice now.",
        path: ["scrapeUrls"],
      });
    }
  });

export const updateClientSchema = z.object({
  name: z.string().min(1).optional(),
  websiteUrl: urlString.optional(),
  competitorUrls: z.array(urlString).optional(),
  industry: z.string().nullable().optional(),
  targetAudience: z.string().nullable().optional(),
  contentRules: z.string().nullable().optional(),
  scrapeUrls: z.array(urlString).optional(),
  gdriveFolderId: z.string().nullable().optional(),
  businessContext: businessContextSchema.nullable().optional(),
});

export const brandVoiceSchema = z.object({
  tone: z.string().min(1),
  person: z.string().min(1),
  sentence_style: z.string().min(1),
  vocabulary: z.array(z.string()),
  avoid: z.array(z.string()),
  opening_style: z.string().min(1),
  cta_style: z.string().min(1),
  industry: z.string().min(1),
  target_audience: z.string().min(1),
});

export const extractBrandVoiceBodySchema = z.object({
  urls: z.array(urlString).min(1, "At least one URL is required"),
});

export const uuidParamSchema = z.string().uuid("Invalid client id");

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
export type BrandVoiceInput = z.infer<typeof brandVoiceSchema>;
