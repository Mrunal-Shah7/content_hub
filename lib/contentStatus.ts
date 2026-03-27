import { ContentStatus } from "@prisma/client";

/** Manual status changes from the UI / PUT …/status (not generation/QA automation). */
const ALLOWED: Record<ContentStatus, ContentStatus[]> = {
  PLANNED: [],
  GENERATING: [],
  DRAFT: ["IN_REVIEW"],
  IN_REVIEW: ["APPROVED", "DRAFT"],
  APPROVED: ["PUBLISHED", "IN_REVIEW"],
  PUBLISHED: ["APPROVED"],
};

export function canTransitionContentStatus(from: ContentStatus, to: ContentStatus): boolean {
  return (ALLOWED[from] ?? []).includes(to);
}

export function allowedNextStatuses(current: ContentStatus): ContentStatus[] {
  return ALLOWED[current] ?? [];
}
