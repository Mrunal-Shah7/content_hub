import { z } from "zod";

const stringList = z.array(z.string().trim().min(1)).optional();

export const serviceDetailSchema = z.object({
  name: z.string().trim().optional(),
  description: z.string().trim().optional(),
  keyBenefits: stringList,
  priceRange: z.string().trim().optional(),
  targetAudience: z.string().trim().optional(),
});

export const businessContextSchema = z.object({
  companyOverview: z.string().trim().optional(),
  services: z.array(serviceDetailSchema).optional(),
  uniqueSellingPoints: stringList,
  teamHighlights: stringList,
  pricingInfo: z.string().trim().optional(),
  clientTestimonials: stringList,
  companyStats: stringList,
  targetMarkets: stringList,
  processOverview: z.string().trim().optional(),
  additionalContext: z.string().trim().optional(),
});

const urlString = z.string().url("Must be a valid URL");

export const businessContextExtractBodySchema = z.object({
  urls: z.array(urlString).min(1, "At least one URL is required"),
});

export type BusinessContextInput = z.infer<typeof businessContextSchema>;
