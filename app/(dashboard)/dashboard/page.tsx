"use client";

import Link from "next/link";
import { addMonths, format, parse } from "date-fns";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Text } from "@heroui/react";
import { ChevronLeft, ChevronRight, PanelTop } from "lucide-react";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import {
  formatMonthHeading,
  MetricCardsGrid,
  type DashboardMetricsDTO,
} from "@/components/dashboard/MetricCardsGrid";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { RecentContentTable, type RecentPieceRow } from "@/components/dashboard/RecentContentTable";
import { StatusDistributionChart } from "@/components/dashboard/StatusDistributionChart";
import { UpcomingContent } from "@/components/calendar/UpcomingContent";
import type { CalendarEntry } from "@/components/calendar/types";
import { useClientContext } from "@/components/providers/ClientProvider";
import type { ContentStatus } from "@prisma/client";

type DashboardPayload = {
  metrics: DashboardMetricsDTO;
  statusDistribution: Record<ContentStatus, number>;
  recentContentPieces: RecentPieceRow[];
};

function defaultMonthKey() {
  return format(new Date(), "yyyy-MM");
}

export default function DashboardPage() {
  const { activeClientId, activeClient, clients, loading: clientsLoading, error: clientsError, refreshClients } =
    useClientContext();
  const [monthKey, setMonthKey] = useState(defaultMonthKey);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [upcoming, setUpcoming] = useState<CalendarEntry[]>([]);
  const [staleCount, setStaleCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (!res.ok) return;
        const j = (await res.json()) as { role?: string };
        if (!cancelled) setRole(j.role ?? null);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/clients/${activeClientId}/dashboard?month=${encodeURIComponent(monthKey)}`,
        { credentials: "include" },
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((j as { error?: string }).error ?? "Failed to load dashboard");
      }
      setData(j as DashboardPayload);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [activeClientId, monthKey]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const monthLabel = formatMonthHeading(monthKey);
  const parsedMonth = useMemo(
    () => parse(`${monthKey}-01`, "yyyy-MM-dd", new Date()),
    [monthKey],
  );

  const loadUpcoming = useCallback(async () => {
    if (!activeClientId) {
      setUpcoming([]);
      return;
    }
    try {
      const current = monthKey;
      const next = format(addMonths(parsedMonth, 1), "yyyy-MM");
      const [r1, r2] = await Promise.all([
        fetch(`/api/clients/${activeClientId}/calendar?month=${encodeURIComponent(current)}`, {
          credentials: "include",
        }),
        fetch(`/api/clients/${activeClientId}/calendar?month=${encodeURIComponent(next)}`, {
          credentials: "include",
        }),
      ]);
      const d1 = r1.ok ? ((await r1.json()) as { entries: CalendarEntry[] }) : { entries: [] };
      const d2 = r2.ok ? ((await r2.json()) as { entries: CalendarEntry[] }) : { entries: [] };
      const today = new Date();
      const merged = [...d1.entries, ...d2.entries]
        .filter((e) => new Date(e.plannedDate) >= today)
        .sort((a, b) => new Date(a.plannedDate).getTime() - new Date(b.plannedDate).getTime())
        .slice(0, 5);
      setUpcoming(merged);
    } catch {
      setUpcoming([]);
    }
  }, [activeClientId, monthKey, parsedMonth]);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  useEffect(() => {
    if (!activeClientId) {
      setStaleCount(0);
      return;
    }
    void (async () => {
      try {
        const res = await fetch(`/api/clients/${activeClientId}/content/refresh-queue`, { credentials: "include" });
        if (!res.ok) return;
        const j = (await res.json()) as { stale?: unknown[]; flagged?: unknown[] };
        setStaleCount((j.stale?.length ?? 0) + (j.flagged?.length ?? 0));
      } catch {
        setStaleCount(0);
      }
    })();
  }, [activeClientId]);

  const shiftMonth = (delta: number) => {
    setMonthKey(format(addMonths(parsedMonth, delta), "yyyy-MM"));
  };

  if (clientsLoading && clients.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Dashboard</h1>
          <Text className="mt-1 text-[var(--seo-mute)]">Loading workspace…</Text>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (clientsError) {
    return (
      <Card className="border border-red-200 bg-red-50/50 p-6">
        <Text className="font-medium text-red-900">{clientsError}</Text>
        <Button className="mt-4" variant="secondary" onPress={() => void refreshClients()}>
          Retry
        </Button>
      </Card>
    );
  }

  if (!clientsLoading && clients.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--seo-border)] bg-[var(--seo-panel)] p-8 text-center shadow-sm">
        <Text className="text-lg font-semibold text-[var(--seo-ink)]">No clients available</Text>
        <Text className="mt-2 text-sm text-[var(--seo-mute)]">
          {role === "ADMIN"
            ? "Create a client under Admin → Clients to get started."
            : "No clients assigned. Contact your admin to get access to a client workspace."}
        </Text>
        {role === "ADMIN" ? (
          <Link
            href="/admin/clients"
            className="mt-6 inline-flex rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)]"
          >
            Go to clients
          </Link>
        ) : null}
      </div>
    );
  }

  if (!activeClientId) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-[var(--seo-border)] bg-gradient-to-br from-slate-50 to-[var(--seo-panel)] p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--seo-accent)]/15 text-[var(--seo-accent)]">
          <PanelTop className="size-7" strokeWidth={2} />
        </div>
        <h1 className="seo-display text-xl font-semibold text-[var(--seo-ink)]">Welcome to SEO Content Platform</h1>
        <Text className="mt-3 text-[var(--seo-mute)]">
          Please select a client from the navbar to view the dashboard for that workspace.
        </Text>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Dashboard</h1>
        <Card className="border border-red-200 bg-red-50/50 p-6">
          <Text className="font-medium text-red-900">{error}</Text>
          <Button className="mt-4" variant="secondary" onPress={() => void loadDashboard()}>
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Dashboard</h1>
          <Text className="mt-1 text-[var(--seo-mute)]">{activeClient?.name ?? "Workspace"}</Text>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  const metrics = data?.metrics;
  const recent = data?.recentContentPieces ?? [];
  const dist = data?.statusDistribution;
  const isEmptyWorkspace =
    metrics &&
    metrics.totalContentPieces === 0 &&
    metrics.tokenUsageThisMonth === 0 &&
    recent.length === 0;

  return (
    <div className="flex flex-col gap-10 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Dashboard</h1>
          <Text className="mt-1 text-[var(--seo-mute)]">
            {activeClient?.name ? (
              <>
                Workspace: <span className="font-medium text-[var(--seo-ink)]">{activeClient.name}</span>
              </>
            ) : (
              "Client-scoped overview"
            )}
          </Text>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] px-2 py-1 shadow-sm">
          <Button
            variant="ghost"
            size="sm"
            className="min-w-0 px-2"
            onPress={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="size-5" />
          </Button>
          <span className="min-w-[10rem] text-center text-sm font-semibold text-[var(--seo-ink)]">{monthLabel}</span>
          <Button
            variant="ghost"
            size="sm"
            className="min-w-0 px-2"
            onPress={() => shiftMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>

      {isEmptyWorkspace ? (
        <Card className="border border-[var(--seo-accent)]/25 bg-gradient-to-r from-[var(--seo-accent)]/8 to-transparent p-6">
          <Text className="text-lg font-semibold text-[var(--seo-ink)]">
            Welcome to {activeClient?.name ?? "this"}&apos;s workspace!
          </Text>
          <Text className="mt-2 text-sm text-[var(--seo-mute)]">
            Get started by generating your first content piece.
          </Text>
          <Link
            href="/content/generate"
            className="mt-4 inline-flex rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)] shadow-sm transition hover:opacity-95"
          >
            Generate content
          </Link>
        </Card>
      ) : null}

      {metrics ? (
        <>
          <section className="space-y-3">
            <MetricCardsGrid metrics={metrics} monthLabel={monthLabel} />
            <div className="flex flex-wrap justify-end gap-3">
              <Link
                href={`/settings/token-usage?month=${encodeURIComponent(monthKey)}`}
                className="text-sm font-medium text-[var(--seo-accent-dim)] hover:underline"
              >
                View token usage details →
              </Link>
            </div>
          </section>

          <section>
            <Text className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Quick actions
            </Text>
            <QuickActions />
          </section>

          {staleCount > 0 ? (
            <section>
              <Card className="border border-amber-200 bg-amber-50/70 p-4">
                <Text className="text-sm font-semibold text-amber-900">
                  {staleCount} pieces may need refreshing — last updated 12+ months ago.
                </Text>
                <Link href="/content/refresh" className="mt-2 inline-block text-sm font-medium text-amber-900 hover:underline">
                  Open refresh queue →
                </Link>
              </Card>
            </section>
          ) : null}

          <section>
            <Text className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Status distribution
            </Text>
            {dist ? <StatusDistributionChart distribution={dist} /> : null}
          </section>

          <section>
            <Text className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Recent content
            </Text>
            <RecentContentTable rows={recent} />
          </section>

          <section>
            <Text className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
              Upcoming content
            </Text>
            <UpcomingContent items={upcoming} />
          </section>
        </>
      ) : null}

      {loading && data ? (
        <Text className="text-xs text-[var(--seo-mute)]">Refreshing…</Text>
      ) : null}
    </div>
  );
}
