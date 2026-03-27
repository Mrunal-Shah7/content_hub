"use client";

import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { useMemo } from "react";
import { CalendarDayCell } from "@/components/calendar/CalendarDayCell";
import type { CalendarEntry } from "@/components/calendar/types";

const weekLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Props = {
  monthDate: Date;
  entriesByDate: Record<string, CalendarEntry[]>;
  dropActiveDay: string | null;
  onEmptyClick: (day: Date) => void;
  onOpenEntry: (entry: CalendarEntry) => void;
  onEditEntry: (entry: CalendarEntry) => void;
  onDragStart: (entry: CalendarEntry) => void;
  onDragEnd: () => void;
  onDragOver: (dayIso: string) => void;
  onDragLeave: () => void;
  onDrop: (dayIso: string) => void;
};

export function CalendarGrid({
  monthDate,
  entriesByDate,
  dropActiveDay,
  onEmptyClick,
  onOpenEntry,
  onEditEntry,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}: Props) {
  const weeks = useMemo(() => {
    const monthStart = startOfMonth(monthDate);
    const monthEnd = endOfMonth(monthDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
    const out: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7));
    return out;
  }, [monthDate]);

  return (
    <div className="min-w-[920px] overflow-x-auto">
      <div className="grid grid-cols-7 gap-2">
        {weekLabels.map((label) => (
          <div key={label} className="px-2 py-1 text-xs font-semibold tracking-wide text-[var(--seo-mute)] uppercase">
            {label}
          </div>
        ))}
      </div>
      <div className="mt-2 grid gap-2">
        {weeks.map((week, idx) => (
          <div key={`w-${idx}`} className="grid grid-cols-7 gap-2">
            {week.map((day) => {
              const iso = format(day, "yyyy-MM-dd");
              return (
                <CalendarDayCell
                  key={iso}
                  day={day}
                  inCurrentMonth={isSameMonth(day, monthDate)}
                  entries={entriesByDate[iso] ?? []}
                  dropActive={dropActiveDay === iso}
                  onEmptyClick={onEmptyClick}
                  onOpenEntry={onOpenEntry}
                  onEditEntry={onEditEntry}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
