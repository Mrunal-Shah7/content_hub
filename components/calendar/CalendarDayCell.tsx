"use client";

import { format, isToday } from "date-fns";
import { useMemo, useState } from "react";
import { Text } from "@heroui/react";
import { CalendarEntryCard } from "@/components/calendar/CalendarEntryCard";
import type { CalendarEntry } from "@/components/calendar/types";

type Props = {
  day: Date;
  inCurrentMonth: boolean;
  entries: CalendarEntry[];
  dropActive: boolean;
  onEmptyClick: (day: Date) => void;
  onOpenEntry: (entry: CalendarEntry) => void;
  onEditEntry: (entry: CalendarEntry) => void;
  onDragStart: (entry: CalendarEntry) => void;
  onDragEnd: () => void;
  onDragOver: (dayIso: string) => void;
  onDragLeave: () => void;
  onDrop: (dayIso: string) => void;
};

export function CalendarDayCell({
  day,
  inCurrentMonth,
  entries,
  dropActive,
  onEmptyClick,
  onOpenEntry,
  onEditEntry,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const dayIso = useMemo(() => format(day, "yyyy-MM-dd"), [day]);
  const visible = expanded ? entries : entries.slice(0, 3);
  const extraCount = Math.max(entries.length - 3, 0);

  return (
    <div
      className={[
        "min-h-[120px] rounded-lg border border-[var(--seo-border)] bg-white p-2 transition",
        inCurrentMonth ? "" : "bg-slate-50/60 opacity-70",
        isToday(day) ? "ring-2 ring-[var(--seo-accent)]/45" : "",
        dropActive ? "border-[var(--seo-accent)] bg-[var(--seo-accent)]/8" : "",
      ].join(" ")}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver(dayIso);
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(dayIso);
      }}
    >
      <div className="mb-2 flex items-center justify-between">
        <Text className={`text-xs font-semibold ${isToday(day) ? "text-[var(--seo-accent-dim)]" : "text-[var(--seo-mute)]"}`}>
          {format(day, "d")}
        </Text>
        {isToday(day) ? <span className="rounded bg-[var(--seo-accent)]/15 px-1.5 py-0.5 text-[10px] text-[var(--seo-accent-dim)]">Today</span> : null}
      </div>

      {entries.length === 0 ? (
        <button
          type="button"
          className="w-full rounded-md border border-dashed border-[var(--seo-border)] px-2 py-4 text-left text-xs text-[var(--seo-mute)] transition hover:border-[var(--seo-accent)]/40 hover:bg-slate-50"
          onClick={() => onEmptyClick(day)}
        >
          + Add entry
        </button>
      ) : (
        <div className="space-y-1.5">
          {visible.map((entry) => (
            <CalendarEntryCard
              key={entry.id}
              entry={entry}
              onOpen={onOpenEntry}
              onEdit={onEditEntry}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
          {extraCount > 0 && !expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="text-xs font-medium text-[var(--seo-accent-dim)] hover:underline"
            >
              +{extraCount} more
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
