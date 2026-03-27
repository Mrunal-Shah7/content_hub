"use client";

import { addMonths, format, parseISO, startOfToday } from "date-fns";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { CalendarHeader } from "@/components/calendar/CalendarHeader";
import { CreateEntryModal } from "@/components/calendar/CreateEntryModal";
import { EditEntryModal } from "@/components/calendar/EditEntryModal";
import type { CalendarEntry, CalendarFilters, ContentPieceOption } from "@/components/calendar/types";
import { useClientContext } from "@/components/providers/ClientProvider";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";

type CalendarResponse = { entries: CalendarEntry[] };
type ContentListResponse = {
  items: Array<{ id: string; title: string; type: ContentPieceOption["type"]; status: ContentPieceOption["status"] }>;
};

function thisMonth() {
  return startOfToday();
}

export default function CalendarPage() {
  const router = useRouter();
  const { activeClientId, activeClient } = useClientContext();
  const [monthDate, setMonthDate] = useState(thisMonth);
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [dropActiveDay, setDropActiveDay] = useState<string | null>(null);
  const [dragEntry, setDragEntry] = useState<CalendarEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDate, setCreateDate] = useState(startOfToday());
  const [editOpen, setEditOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<CalendarEntry | null>(null);
  const [contentOptions, setContentOptions] = useState<ContentPieceOption[]>([]);
  const [filters, setFilters] = useState<CalendarFilters>({ platform: "", status: "", assignedTo: "" });
  const [rescheduling, setRescheduling] = useState(false);

  const monthKey = useMemo(() => format(monthDate, "yyyy-MM"), [monthDate]);

  const loadContentOptions = useCallback(async () => {
    if (!activeClientId) return;
    const res = await fetch(`/api/clients/${activeClientId}/content?limit=100`, { credentials: "include" });
    if (!res.ok) {
      setContentOptions([]);
      return;
    }
    const data = (await res.json()) as ContentListResponse;
    setContentOptions(data.items.map((r) => ({ id: r.id, title: r.title, type: r.type, status: r.status })));
  }, [activeClientId]);

  const loadEntries = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ month: monthKey });
      if (filters.platform) qs.set("platform", filters.platform);
      if (filters.status) qs.set("status", filters.status);
      if (filters.assignedTo) qs.set("assignedTo", filters.assignedTo);
      const res = await fetch(`/api/clients/${activeClientId}/calendar?${qs.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to load calendar");
      }
      const data = (await res.json()) as CalendarResponse;
      setEntries(data.entries);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to load calendar");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [activeClientId, filters.assignedTo, filters.platform, filters.status, monthKey]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    void loadContentOptions();
  }, [loadContentOptions]);

  const writerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      const id = entry.contentPiece?.assignedToId;
      const name = entry.contentPiece?.assignedToName;
      if (id && name) map.set(id, name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [entries]);

  const entriesByDate = useMemo(() => {
    const grouped: Record<string, CalendarEntry[]> = {};
    for (const entry of entries) {
      const key = format(parseISO(entry.plannedDate), "yyyy-MM-dd");
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(entry);
    }
    return grouped;
  }, [entries]);

  const linkedPieceIdsThisMonth = useMemo(
    () => new Set(entries.map((e) => e.contentPieceId).filter((id): id is string => Boolean(id))),
    [entries],
  );
  const createContentOptions = useMemo(
    () => contentOptions.filter((opt) => !linkedPieceIdsThisMonth.has(opt.id)),
    [contentOptions, linkedPieceIdsThisMonth],
  );
  const editContentOptions = useMemo(() => {
    const selectedId = editEntry?.contentPieceId;
    return contentOptions.filter((opt) => opt.id === selectedId || !linkedPieceIdsThisMonth.has(opt.id));
  }, [contentOptions, editEntry?.contentPieceId, linkedPieceIdsThisMonth]);

  const openFromCard = (entry: CalendarEntry) => {
    if (entry.contentPieceId) {
      router.push(`/content/${entry.contentPieceId}`);
      return;
    }
    setEditEntry(entry);
    setEditOpen(true);
  };

  const beginCreate = (date: Date) => {
    setCreateDate(date);
    setCreateOpen(true);
  };

  const onDrop = async (targetIso: string) => {
    const entry = dragEntry;
    setDropActiveDay(null);
    setDragEntry(null);
    if (!activeClientId || !entry) return;

    const sourceIso = format(parseISO(entry.plannedDate), "yyyy-MM-dd");
    if (sourceIso === targetIso) return;

    setRescheduling(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/calendar/${entry.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plannedDate: targetIso }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to reschedule");
      }
      toast.success(`Rescheduled to ${format(parseISO(`${targetIso}T00:00:00`), "MMM d, yyyy")}`);
      await loadEntries();
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Failed to reschedule");
    } finally {
      setRescheduling(false);
    }
  };

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] p-8 text-center">
        <Text className="text-[var(--seo-mute)]">
          Please select a client from the navbar to view the content calendar.
        </Text>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      <CalendarHeader
        currentMonth={monthDate}
        activeClientName={activeClient?.name ?? null}
        filters={filters}
        writers={writerOptions}
        onPrevMonth={() => setMonthDate((prev) => addMonths(prev, -1))}
        onNextMonth={() => setMonthDate((prev) => addMonths(prev, 1))}
        onToday={() => setMonthDate(startOfToday())}
        onOpenCreate={() => beginCreate(startOfToday())}
        onFiltersChange={setFilters}
      />

      {loading ? (
        <Text className="text-sm text-[var(--seo-mute)]">Loading calendar…</Text>
      ) : (
        <CalendarGrid
          monthDate={monthDate}
          entriesByDate={entriesByDate}
          dropActiveDay={dropActiveDay}
          onEmptyClick={beginCreate}
          onOpenEntry={openFromCard}
          onEditEntry={(entry) => {
            setEditEntry(entry);
            setEditOpen(true);
          }}
          onDragStart={(entry) => setDragEntry(entry)}
          onDragEnd={() => {
            setDragEntry(null);
            setDropActiveDay(null);
          }}
          onDragOver={(dayIso) => setDropActiveDay(dayIso)}
          onDragLeave={() => setDropActiveDay(null)}
          onDrop={(dayIso) => void onDrop(dayIso)}
        />
      )}

      <CreateEntryModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        clientId={activeClientId}
        defaultDate={createDate}
        contentOptions={createContentOptions}
        onCreated={() => void loadEntries()}
      />

      <EditEntryModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        clientId={activeClientId}
        entry={editEntry}
        contentOptions={editContentOptions}
        onSaved={() => void loadEntries()}
      />
      <FullScreenLoadingOverlay show={rescheduling} message="Rescheduling calendar entry..." />
    </div>
  );
}
