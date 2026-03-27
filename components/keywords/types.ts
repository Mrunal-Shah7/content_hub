import type { KeywordIntent, KeywordPriority, KeywordStatus } from "@prisma/client";

export type KeywordRow = {
  id: string;
  keyword: string;
  monthlyVolume: number | null;
  difficulty: number | null;
  intent: KeywordIntent | null;
  cluster: string | null;
  priority: KeywordPriority;
  status: KeywordStatus;
  createdAt: string;
  updatedAt: string;
};

export type KeywordStatsShape = {
  total: number;
  byPriority: { HIGH: number; MEDIUM: number; LOW: number };
  byStatus: { NEW: number; ASSIGNED: number; PUBLISHED: number };
};

export type KeywordFiltersState = {
  search: string;
  intent: KeywordIntent | "ALL";
  cluster: string;
  priority: KeywordPriority | "ALL";
  status: KeywordStatus | "ALL";
};

export type KeywordSortBy =
  | "keyword"
  | "monthlyVolume"
  | "difficulty"
  | "intent"
  | "cluster"
  | "priority"
  | "status"
  | "createdAt";
