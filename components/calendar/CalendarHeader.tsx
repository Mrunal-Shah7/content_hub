"use client";

import type { ContentStatus, Platform } from "@prisma/client";
import { format } from "date-fns";
import { Button, Text } from "@heroui/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarFilters } from "@/components/calendar/types";

type WriterOption = { id: string; name: string };

type Props = {
  currentMonth: Date;
  activeClientName: string | null;
  filters: CalendarFilters;
  writers: WriterOption[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onOpenCreate: () => void;
  onFiltersChange: (filters: CalendarFilters) => void;
};

const platforms: Platform[] = ["WEBSITE", "LINKEDIN", "INSTAGRAM", "FACEBOOK", "TWITTER", "REDDIT"];
const statuses: ContentStatus[] = ["PLANNED", "GENERATING", "DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED"];

export function CalendarHeader({
  currentMonth,
  activeClientName,
  filters,
  writers,
  onPrevMonth,
  onNextMonth,
  onToday,
  onOpenCreate,
  onFiltersChange,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            Content Calendar
          </h1>
          <Text className="mt-1 text-sm text-[var(--seo-mute)]">
            {activeClientName ? `Workspace: ${activeClientName}` : "Client-scoped monthly planning"}
          </Text>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onPress={onToday}>Today</Button>
          <Button variant="secondary" onPress={onOpenCreate}>New Entry</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onPress={onPrevMonth} aria-label="Previous month">
            <ChevronLeft className="size-5" />
          </Button>
          <div className="min-w-[12rem] text-center text-lg font-semibold text-[var(--seo-ink)]">
            {format(currentMonth, "MMMM yyyy")}
          </div>
          <Button variant="ghost" size="sm" onPress={onNextMonth} aria-label="Next month">
            <ChevronRight className="size-5" />
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
            value={filters.platform}
            onChange={(e) => onFiltersChange({ ...filters, platform: e.target.value as Platform | "" })}
          >
            <option value="">All Platforms</option>
            {platforms.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
            value={filters.status}
            onChange={(e) => onFiltersChange({ ...filters, status: e.target.value as ContentStatus | "" })}
          >
            <option value="">All Statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </select>
          <select
            className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
            value={filters.assignedTo}
            onChange={(e) => onFiltersChange({ ...filters, assignedTo: e.target.value })}
          >
            <option value="">All Writers</option>
            {writers.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
