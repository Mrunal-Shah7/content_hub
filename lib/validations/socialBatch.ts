import { ContentType } from "@prisma/client";
import { z } from "zod";

const socialTypes = z.enum([
  ContentType.LINKEDIN,
  ContentType.INSTAGRAM,
  ContentType.FACEBOOK,
  ContentType.TWITTER,
  ContentType.REDDIT,
]);

export const generateBatchBodySchema = z
  .object({
    title: z.string().min(1),
    contentType: socialTypes,
    templateId: z.string().uuid().optional().nullable(),
    clientTemplateId: z.string().uuid().optional().nullable(),
    formFieldValues: z.record(z.string(), z.unknown()),
    systemPrompt: z.string().optional(),
    userPrompt: z.string().optional(),
    model: z.string().optional(),
    maxTokens: z.number().int().min(1).max(200_000),
    count: z.number().int().min(2).max(5),
  })
  .superRefine((data, ctx) => {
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
  });

export type GenerateBatchBody = z.infer<typeof generateBatchBodySchema>;
