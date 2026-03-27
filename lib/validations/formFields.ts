import { BlogSubtype, ContentType, PageType } from "@prisma/client";
import { z } from "zod";

export const formFieldDefinitionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(["text", "textarea", "number", "select", "multiselect", "tags"]),
  required: z.boolean(),
  placeholder: z.string().optional(),
  defaultValue: z.unknown().optional(),
  options: z.array(z.string()).optional(),
});

export const putFormFieldsBodySchema = z.object({
  fields: z.array(formFieldDefinitionSchema).min(1),
  blogSubtype: z.nativeEnum(BlogSubtype).optional().nullable(),
  pageType: z.nativeEnum(PageType).optional().nullable(),
});

export const formFieldsQuerySchema = z.object({
  blogSubtype: z.nativeEnum(BlogSubtype).optional(),
  pageType: z.nativeEnum(PageType).optional(),
});
