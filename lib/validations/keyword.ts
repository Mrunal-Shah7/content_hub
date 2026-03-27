import { KeywordIntent, KeywordPriority, KeywordStatus } from "@prisma/client";
import { z } from "zod";

export const keywordSortFieldSchema = z.enum([
  "keyword",
  "monthlyVolume",
  "difficulty",
  "intent",
  "cluster",
  "priority",
  "status",
  "createdAt",
]);

export const listKeywordsQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  intent: z.nativeEnum(KeywordIntent).optional(),
  cluster: z.string().trim().min(1).optional(),
  priority: z.nativeEnum(KeywordPriority).optional(),
  status: z.nativeEnum(KeywordStatus).optional(),
  sortBy: keywordSortFieldSchema.default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const keywordBaseInputSchema = z.object({
  keyword: z.string().trim().min(1),
  monthlyVolume: z.number().int().min(0).optional().nullable(),
  difficulty: z.number().int().min(0).max(100).optional().nullable(),
  intent: z.nativeEnum(KeywordIntent).optional().nullable(),
  cluster: z.string().trim().min(1).optional().nullable(),
  priority: z.nativeEnum(KeywordPriority).optional().default("MEDIUM"),
});

export const createKeywordSingleSchema = keywordBaseInputSchema;

export const createKeywordBulkSchema = z.object({
  keywords: z.array(keywordBaseInputSchema).min(1),
});

export const updateKeywordSchema = z
  .object({
    keyword: z.string().trim().min(1).optional(),
    monthlyVolume: z.number().int().min(0).nullable().optional(),
    difficulty: z.number().int().min(0).max(100).nullable().optional(),
    intent: z.nativeEnum(KeywordIntent).nullable().optional(),
    cluster: z.string().trim().min(1).nullable().optional(),
    priority: z.nativeEnum(KeywordPriority).optional(),
    status: z.nativeEnum(KeywordStatus).optional(),
  })
  .strict();

export const importKeywordCsvSchema = z.object({
  csvContent: z.string().min(1),
});
