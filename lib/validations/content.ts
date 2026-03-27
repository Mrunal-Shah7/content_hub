import { BlogSubtype, ContentStatus, ContentType, PageType } from "@prisma/client";
import { z } from "zod";

export const listContentQuerySchema = z.object({
  type: z.nativeEnum(ContentType).optional(),
  status: z.nativeEnum(ContentStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createContentPieceSchema = z.object({
  title: z.string().min(1),
  type: z.nativeEnum(ContentType),
  blogSubtype: z.nativeEnum(BlogSubtype).optional().nullable(),
  pageType: z.nativeEnum(PageType).optional().nullable(),
  primaryKeyword: z.string().optional().nullable(),
  wordCountTarget: z.number().int().positive().optional().nullable(),
  scheduledDate: z.union([z.string(), z.coerce.date()]).optional().nullable(),
});

export const contentBriefBodySchema = z.object({
  contentType: z.nativeEnum(ContentType),
  blogSubtype: z.nativeEnum(BlogSubtype).optional().nullable(),
  pageType: z.nativeEnum(PageType).optional().nullable(),
  pageSections: z.array(z.string()).optional().nullable(),
  templateId: z.string().uuid().optional().nullable(),
  clientTemplateId: z.string().uuid().optional().nullable(),
  formFieldValues: z.record(z.string(), z.unknown()).default({}),
  wordCountTarget: z.number().int().positive().optional().nullable(),
});

const generateContentBodySchemaBase = z.object({
    title: z.string().min(1),
    contentType: z.nativeEnum(ContentType),
    blogSubtype: z.nativeEnum(BlogSubtype).optional().nullable(),
    pageType: z.nativeEnum(PageType).optional().nullable(),
    pageSections: z.array(z.string()).optional().nullable(),
    primaryKeyword: z.string().optional().nullable(),
    lsiKeywords: z.array(z.string()).optional().nullable(),
    paaQuestions: z.array(z.string()).optional().nullable(),
    wordCountTarget: z.number().int().positive().optional().nullable(),
    templateId: z.string().uuid().optional().nullable(),
    clientTemplateId: z.string().uuid().optional().nullable(),
    formFieldValues: z.record(z.string(), z.unknown()).optional().default({}),
    /** Omit both to assemble server-side (writer flow). */
    systemPrompt: z.string().optional(),
    userPrompt: z.string().optional(),
    /** Required when using custom prompts; optional when prompts are assembled server-side. */
    model: z.string().optional(),
    maxTokens: z.number().int().min(1).max(200_000),
    /** When true and long-form blog (2-step), response is NDJSON with phase updates. */
    streamProgress: z.boolean().optional(),
    /** Haiku planning step (long-form blog only); defaults applied if omitted. */
    blogPlanningSystemPrompt: z.string().min(1).optional(),
    blogPlanningUserPrompt: z.string().min(1).optional(),
  });

function refinePromptOverride(
  data: z.infer<typeof generateContentBodySchemaBase>,
  ctx: z.RefinementCtx,
) {
  const sp = data.systemPrompt?.trim() ?? "";
  const up = data.userPrompt?.trim() ?? "";
  if (Boolean(sp) !== Boolean(up)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Provide both systemPrompt and userPrompt, or omit both for auto-assembly.",
      path: ["systemPrompt"],
    });
  }
  if (sp && up && !(data.model?.trim())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Model is required when using custom prompts.",
      path: ["model"],
    });
  }
}

export const generateContentBodySchema = generateContentBodySchemaBase.superRefine(refinePromptOverride);

/** Same as generate; title optional (falls back to existing piece). */
export const regenerateContentBodySchema = generateContentBodySchemaBase
  .extend({
    title: z.string().min(1).optional(),
  })
  .superRefine(refinePromptOverride);

export const updateContentStatusSchema = z.object({
  status: z.nativeEnum(ContentStatus),
});

export const qaRunBodySchema = z.object({
  contentHtml: z.string().optional(),
  metaTitle: z.string().nullable().optional(),
  metaDescription: z.string().nullable().optional(),
});

export const qaOverrideBodySchema = z.object({
  override: z.boolean(),
  reason: z.string().optional(),
});

export const updateContentPieceSchema = z
  .object({
    title: z.string().min(1).optional(),
    blogSubtype: z.nativeEnum(BlogSubtype).optional().nullable(),
    pageType: z.nativeEnum(PageType).optional().nullable(),
    pageSections: z.array(z.string()).optional().nullable(),
    primaryKeyword: z.string().optional().nullable(),
    lsiKeywords: z.array(z.string()).optional().nullable(),
    paaQuestions: z.array(z.string()).optional().nullable(),
    hTagOutline: z.array(z.string()).optional().nullable(),
    wordCountTarget: z.number().int().positive().optional().nullable(),
    contentJson: z.unknown().optional().nullable(),
    contentHtml: z.string().optional().nullable(),
    metaTitle: z.string().optional().nullable(),
    metaDescription: z.string().optional().nullable(),
    status: z.nativeEnum(ContentStatus).optional(),
    qaPassed: z.boolean().optional().nullable(),
    qaNotes: z.unknown().optional().nullable(),
    scheduledDate: z.union([z.string(), z.coerce.date()]).optional().nullable(),
    isRefresh: z.boolean().optional(),
    publishedUrl: z.string().optional().nullable(),
    promptUsed: z.string().optional().nullable(),
    systemPromptUsed: z.string().optional().nullable(),
    modelUsed: z.string().optional().nullable(),
    maxTokensSent: z.number().int().optional().nullable(),
    templateId: z.string().uuid().optional().nullable(),
    clientTemplateId: z.string().uuid().optional().nullable(),
    formFieldValues: z.record(z.string(), z.unknown()).optional().nullable(),
    gdocUrl: z.string().optional().nullable(),
    assignedToId: z.string().uuid().optional().nullable(),
    /** When saving body content, optional note stored on the new version. */
    changeNote: z.string().optional().nullable(),
  })
  .strict();
