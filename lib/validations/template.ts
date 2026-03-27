import { BlogSubtype, ContentType, PageType } from "@prisma/client";
import { z } from "zod";

const uuid = z.string().uuid();

const hTagJson = z.union([z.array(z.string()), z.null()]).optional();
const pageSectionsJson = z.union([z.array(z.string()), z.null()]).optional();

function templateTypeRefine<T extends { contentType?: ContentType; blogSubtype?: BlogSubtype | null; pageType?: PageType | null }>(
  d: T,
  ctx: z.RefinementCtx,
) {
  if (d.contentType !== undefined && d.contentType !== ContentType.BLOG && d.blogSubtype != null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "blogSubtype is only valid when contentType is BLOG",
      path: ["blogSubtype"],
    });
  }
  if (d.contentType !== undefined && d.contentType !== ContentType.WEBPAGE && d.pageType != null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "pageType is only valid when contentType is WEBPAGE",
      path: ["pageType"],
    });
  }
}

export const createGlobalTemplateSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    description: z.string().optional().nullable(),
    contentType: z.nativeEnum(ContentType),
    blogSubtype: z.nativeEnum(BlogSubtype).nullish(),
    pageType: z.nativeEnum(PageType).nullish(),
    /** Omitted by writers — server copies from the default template for this type. */
    systemPrompt: z.string().optional(),
    userPrompt: z.string().optional(),
    hTagStructure: hTagJson,
    pageSections: pageSectionsJson,
    promptInstructions: z.string().optional().nullable(),
  })
  .superRefine(templateTypeRefine)
  .superRefine((data, ctx) => {
    const sp = data.systemPrompt?.trim() ?? "";
    const up = data.userPrompt?.trim() ?? "";
    if (Boolean(sp) !== Boolean(up)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide both system and user prompts, or omit both to inherit from the default template.",
        path: ["systemPrompt"],
      });
    }
  });

export const updateGlobalTemplateSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    contentType: z.nativeEnum(ContentType).optional(),
    blogSubtype: z.nativeEnum(BlogSubtype).nullish(),
    pageType: z.nativeEnum(PageType).nullish(),
    systemPrompt: z.string().min(1).optional(),
    userPrompt: z.string().min(1).optional(),
    hTagStructure: hTagJson,
    pageSections: pageSectionsJson,
    promptInstructions: z.string().optional().nullable(),
  })
  .superRefine(templateTypeRefine);

const blogSubtypeQueryFilter = z.union([z.nativeEnum(BlogSubtype), z.literal("GENERIC")]).optional();
const pageTypeQueryFilter = z.union([z.nativeEnum(PageType), z.literal("GENERIC")]).optional();

export const listTemplatesQuerySchema = z.object({
  contentType: z.nativeEnum(ContentType).optional(),
  blogSubtype: blogSubtypeQueryFilter,
  pageType: pageTypeQueryFilter,
});

export const createClientTemplateSchema = z
  .object({
    templateId: uuid,
    name: z.string().min(1, "Name is required"),
    systemPrompt: z.string().optional(),
    userPrompt: z.string().optional(),
    hTagStructure: hTagJson,
    pageSections: pageSectionsJson,
    promptInstructions: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const sp = data.systemPrompt?.trim() ?? "";
    const up = data.userPrompt?.trim() ?? "";
    if (Boolean(sp) !== Boolean(up)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide both prompts or omit both to inherit from the parent template.",
        path: ["systemPrompt"],
      });
    }
  });

export const updateClientTemplateSchema = z.object({
  name: z.string().min(1).optional(),
  systemPrompt: z.string().min(1).optional(),
  userPrompt: z.string().min(1).optional(),
  hTagStructure: hTagJson,
  pageSections: pageSectionsJson,
  promptInstructions: z.string().optional().nullable(),
});

export const listClientTemplatesQuerySchema = z.object({
  contentType: z.nativeEnum(ContentType).optional(),
  blogSubtype: blogSubtypeQueryFilter,
  pageType: pageTypeQueryFilter,
});

export type CreateGlobalTemplateInput = z.infer<typeof createGlobalTemplateSchema>;
export type UpdateGlobalTemplateInput = z.infer<typeof updateGlobalTemplateSchema>;
export type CreateClientTemplateInput = z.infer<typeof createClientTemplateSchema>;
export type UpdateClientTemplateInput = z.infer<typeof updateClientTemplateSchema>;
