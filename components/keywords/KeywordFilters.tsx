"use client";

import type { KeywordIntent, KeywordPriority, KeywordStatus } from "@prisma/client";
import { Button, Input } from "@heroui/react";
import { Search } from "lucide-react";
import type { KeywordFiltersState } from "./types";

type Props = {
  filters: KeywordFiltersState;
  clusters: string[];
  onChange: (next: KeywordFiltersState) => void;
  onClear: () => void;
};

export function KeywordFilters({ filters, clusters, onChange, onClear }: Props) {
  return (
    <div className="grid gap-3 rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-4 shadow-sm lg:grid-cols-6">
      <Input
        value={filters.search}
        onChange={(e) => onChange({ ...filters, search: e.target.value })}
        placeholder="Search keywords"
        startContent={<Search className="size-4 text-[var(--seo-mute)]" />}
        className="lg:col-span-2"
      />

      <select
        className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
        value={filters.intent}
        onChange={(e) =>
          onChange({ ...filters, intent: (e.target.value || "ALL") as KeywordIntent | "ALL" })
        }
      >
        <option value="ALL">All intents</option>
        <option value="INFORMATIONAL">INFORMATIONAL</option>
        <option value="COMMERCIAL">COMMERCIAL</option>
        <option value="TRANSACTIONAL">TRANSACTIONAL</option>
        <option value="NAVIGATIONAL">NAVIGATIONAL</option>
      </select>

      <select
        className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
        value={filters.cluster}
        onChange={(e) => onChange({ ...filters, cluster: e.target.value })}
      >
        <option value="">All clusters</option>
        {clusters.map((cluster) => (
          <option key={cluster} value={cluster}>
            {cluster}
          </option>
        ))}
      </select>

      <select
        className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
        value={filters.priority}
        onChange={(e) =>
          onChange({ ...filters, priority: (e.target.value || "ALL") as KeywordPriority | "ALL" })
        }
      >
        <option value="ALL">All priorities</option>
        <option value="HIGH">HIGH</option>
        <option value="MEDIUM">MEDIUM</option>
        <option value="LOW">LOW</option>
      </select>

      <select
        className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
        value={filters.status}
        onChange={(e) =>
          onChange({ ...filters, status: (e.target.value || "ALL") as KeywordStatus | "ALL" })
        }
      >
        <option value="ALL">All statuses</option>
        <option value="NEW">NEW</option>
        <option value="ASSIGNED">ASSIGNED</option>
        <option value="PUBLISHED">PUBLISHED</option>
      </select>

      <Button variant="secondary" onPress={onClear}>
        Clear Filters
      </Button>
    </div>
  );
}
