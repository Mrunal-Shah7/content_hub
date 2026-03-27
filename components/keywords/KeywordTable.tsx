"use client";

import { Button, Pagination, Text } from "@heroui/react";
import type { KeywordSortBy, KeywordRow } from "./types";

type Props = {
  rows: KeywordRow[];
  total: number;
  page: number;
  limit: number;
  sortBy: KeywordSortBy;
  sortOrder: "asc" | "desc";
  onSort: (field: KeywordSortBy) => void;
  onPageChange: (page: number) => void;
  onEdit: (row: KeywordRow) => void;
  onDelete: (row: KeywordRow) => void;
  onCreateContent: (row: KeywordRow) => void;
};

function badgeClass(tone: "blue" | "purple" | "green" | "gray" | "red" | "amber") {
  if (tone === "blue") return "bg-blue-100 text-blue-900";
  if (tone === "purple") return "bg-violet-100 text-violet-900";
  if (tone === "green") return "bg-emerald-100 text-emerald-900";
  if (tone === "red") return "bg-red-100 text-red-900";
  if (tone === "amber") return "bg-amber-100 text-amber-900";
  return "bg-slate-200 text-slate-800";
}

function sortArrow(field: KeywordSortBy, sortBy: KeywordSortBy, sortOrder: "asc" | "desc") {
  if (field !== sortBy) return "";
  return sortOrder === "asc" ? "↑" : "↓";
}

export function KeywordTable(props: Props) {
  const {
    rows,
    total,
    page,
    limit,
    sortBy,
    sortOrder,
    onSort,
    onPageChange,
    onEdit,
    onDelete,
    onCreateContent,
  } = props;

  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--seo-border)] bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
              {[
                ["keyword", "Keyword"],
                ["monthlyVolume", "Volume"],
                ["difficulty", "Difficulty"],
                ["intent", "Intent"],
                ["cluster", "Cluster"],
                ["priority", "Priority"],
                ["status", "Status"],
              ].map(([field, label]) => (
                <th key={field} className="px-4 py-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-[var(--seo-ink)]"
                    onClick={() => onSort(field as KeywordSortBy)}
                  >
                    {label} <span>{sortArrow(field as KeywordSortBy, sortBy, sortOrder)}</span>
                  </button>
                </th>
              ))}
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-[var(--seo-border)]/70 last:border-0">
                <td className="px-4 py-3 font-semibold text-[var(--seo-ink)]">{row.keyword}</td>
                <td className="px-4 py-3 text-[var(--seo-mute)]">
                  {row.monthlyVolume == null ? "—" : row.monthlyVolume.toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  {row.difficulty == null ? (
                    "—"
                  ) : (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        row.difficulty <= 30
                          ? "bg-emerald-100 text-emerald-900"
                          : row.difficulty <= 60
                            ? "bg-amber-100 text-amber-900"
                            : "bg-red-100 text-red-900"
                      }`}
                    >
                      {row.difficulty}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {row.intent ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass(
                        row.intent === "INFORMATIONAL"
                          ? "blue"
                          : row.intent === "COMMERCIAL"
                            ? "purple"
                            : row.intent === "TRANSACTIONAL"
                              ? "green"
                              : "gray",
                      )}`}
                    >
                      {row.intent}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-[var(--seo-mute)]">{row.cluster ?? "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass(
                      row.priority === "HIGH" ? "red" : row.priority === "MEDIUM" ? "amber" : "gray",
                    )}`}
                  >
                    {row.priority}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeClass(
                      row.status === "NEW" ? "blue" : row.status === "ASSIGNED" ? "purple" : "green",
                    )}`}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="secondary" onPress={() => onEdit(row)}>
                      Edit
                    </Button>
                    <Button size="sm" className="bg-[var(--seo-accent)] text-[var(--seo-void)]" onPress={() => onCreateContent(row)}>
                      Create Content
                    </Button>
                    <Button size="sm" className="bg-red-600 text-white" onPress={() => onDelete(row)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--seo-border)] px-4 py-3">
        <Text className="text-sm text-[var(--seo-mute)]">
          Showing {start}-{end} of {total} keywords
        </Text>
        <Pagination page={page} total={totalPages} onChange={onPageChange} />
      </div>
    </div>
  );
}
