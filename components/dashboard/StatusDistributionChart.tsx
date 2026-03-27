"use client";

import { Text } from "@heroui/react";
import type { ContentStatus } from "@prisma/client";

const STATUS_ORDER: ContentStatus[] = [
  "PLANNED",
  "GENERATING",
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "PUBLISHED",
];

const STATUS_COLORS: Record<ContentStatus, string> = {
  PLANNED: "bg-slate-400",
  GENERATING: "bg-blue-500",
  DRAFT: "bg-amber-500",
  IN_REVIEW: "bg-violet-500",
  APPROVED: "bg-emerald-500",
  PUBLISHED: "bg-teal-600",
};

const STATUS_LABEL: Record<ContentStatus, string> = {
  PLANNED: "Planned",
  GENERATING: "Generating",
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  PUBLISHED: "Published",
};

type Props = {
  distribution: Record<ContentStatus, number>;
};

export function StatusDistributionChart({ distribution }: Props) {
  const entries = STATUS_ORDER.map((s) => ({ status: s, count: distribution[s] ?? 0 })).filter(
    (e) => e.count > 0,
  );
  const max = Math.max(1, ...entries.map((e) => e.count));

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/60 p-8 text-center">
        <Text className="text-sm text-[var(--seo-mute)]">No content pieces yet — status chart will appear here.</Text>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-5 shadow-sm">
      <Text className="text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
        Content by status
      </Text>
      <ul className="mt-4 space-y-3">
        {entries.map(({ status, count }) => (
          <li key={status} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm">
            <span className="font-medium text-[var(--seo-ink)]">{STATUS_LABEL[status]}</span>
            <div className="h-2.5 min-w-0 overflow-hidden rounded-full bg-slate-200/90">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ${STATUS_COLORS[status]}`}
                style={{ width: `${(count / max) * 100}%` }}
              />
            </div>
            <span className="w-8 text-right tabular-nums font-semibold text-[var(--seo-ink)]">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
