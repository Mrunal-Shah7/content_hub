import type { BlogSubtype, ContentStatus, ContentType, Platform } from "@prisma/client";

export type CalendarEntry = {
  id: string;
  clientId: string;
  contentPieceId: string | null;
  plannedDate: string;
  platform: Platform;
  month: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  contentPiece: {
    id: string;
    title: string;
    type: ContentType;
    blogSubtype: BlogSubtype | null;
    status: ContentStatus;
    modelUsed?: string | null;
    primaryKeyword: string | null;
    assignedToId?: string | null;
    assignedToName: string | null;
  } | null;
};

export type CalendarFilters = {
  platform: Platform | "";
  status: ContentStatus | "";
  assignedTo: string;
};

export type ContentPieceOption = {
  id: string;
  title: string;
  type: ContentType;
  status: ContentStatus;
};
