import { ContentStatus, Platform } from "@prisma/client";
import { z } from "zod";

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

export const listCalendarQuerySchema = z.object({
  month: z.string().regex(monthRegex, "month must be YYYY-MM"),
  platform: z.nativeEnum(Platform).optional(),
  status: z.nativeEnum(ContentStatus).optional(),
  assignedTo: z.string().uuid().optional(),
});

export const createCalendarEntrySchema = z.object({
  plannedDate: z.union([z.string().min(1), z.coerce.date()]),
  platform: z.nativeEnum(Platform),
  contentPieceId: z.string().uuid().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateCalendarEntrySchema = z
  .object({
    plannedDate: z.union([z.string().min(1), z.coerce.date()]).optional(),
    platform: z.nativeEnum(Platform).optional(),
    contentPieceId: z.string().uuid().optional().nullable(),
    notes: z.string().optional().nullable(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: "At least one field must be provided",
  });
