"use client";

import { Text } from "@heroui/react";
import type { KeywordStatsShape } from "./types";

export function KeywordStats({ stats }: { stats: KeywordStatsShape }) {
  return (
    <div className="grid gap-3 rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-4 shadow-sm md:grid-cols-3">
      <div>
        <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">Total keywords: </Text>
        <Text className="mt-1 text-xl font-semibold text-[var(--seo-ink)]">{stats.total.toLocaleString()}</Text>
      </div>
      <div>
        <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">By priority</Text>
        <Text className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--seo-ink)]">
          <span>
            HIGH: <span className="ml-1 font-medium">{stats.byPriority.HIGH}</span>
          </span>
          <span>
            MEDIUM: <span className="ml-1 font-medium">{stats.byPriority.MEDIUM}</span>
          </span>
          <span>
            LOW: <span className="ml-1 font-medium">{stats.byPriority.LOW}</span>
          </span>
        </Text>
      </div>
      <div>
        <Text className="text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">By status</Text>
        <Text className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--seo-ink)]">
          <span>
            New: <span className="ml-1 font-medium">{stats.byStatus.NEW}</span>
          </span>
          <span>
            Assigned: <span className="ml-1 font-medium">{stats.byStatus.ASSIGNED}</span>
          </span>
          <span>
            Published: <span className="ml-1 font-medium">{stats.byStatus.PUBLISHED}</span>
          </span>
        </Text>
      </div>
    </div>
  );
}
