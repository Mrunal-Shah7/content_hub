"use client";

import Link from "next/link";
import { addMonths, format, parse } from "date-fns";
import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, Text } from "@heroui/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthHeading } from "@/components/dashboard/MetricCardsGrid";
import { useClientContext } from "@/components/providers/ClientProvider";

type Summary = {
  totalTokens: number;
  totalCost: number;
  byModel: Record<string, { tokens: number; cost: number; callCount: number }>;
  byPurpose: Record<string, { tokens: number; cost: number; callCount: number }>;
  dailyUsage: { date: string; tokens: number; cost: number }[];
};

type LogRow = {
  id: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  maxTokensSent: number;
  costEstimate: number;
  purpose: string;
  contentPieceId: string | null;
  contentPieceTitle: string | null;
  userName: string;
  createdAt: string;
};

type ContentUsageGroup = {
  key: string;
  contentPieceId: string | null;
  contentPieceTitle: string;
  callCount: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  totalCost: number;
  latestCreatedAt: string;
  rows: LogRow[];
};

function defaultMonthKey() {
  return format(new Date(), "yyyy-MM");
}

function TokenUsagePageInner() {
  const sp = useSearchParams();
  const initialMonth = sp.get("month") && /^\d{4}-\d{2}$/.test(sp.get("month")!) ? sp.get("month")! : defaultMonthKey();
  const { activeClientId, activeClient, loading: clientsLoading } = useClientContext();
  const [monthKey, setMonthKey] = useState(initialMonth);
  const [purpose, setPurpose] = useState<string>("");
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [limit] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const parsedMonth = parse(`${monthKey}-01`, "yyyy-MM-dd", new Date());
  const monthLabel = formatMonthHeading(monthKey);

  const purposeOptions = useMemo(() => {
    if (!summary?.byPurpose) return [];
    return Object.keys(summary.byPurpose).sort();
  }, [summary]);

  const loadSummary = useCallback(async () => {
    if (!activeClientId) return;
    const res = await fetch(
      `/api/clients/${activeClientId}/token-usage/summary?month=${encodeURIComponent(monthKey)}`,
      { credentials: "include" },
    );
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((j as { error?: string }).error ?? "Failed to load summary");
    setSummary(j as Summary);
  }, [activeClientId, monthKey]);

  const loadLogs = useCallback(async () => {
    if (!activeClientId) return;
    const p = new URLSearchParams();
    p.set("month", monthKey);
    p.set("page", String(page));
    p.set("limit", String(limit));
    if (purpose) p.set("purpose", purpose);
    const res = await fetch(`/api/clients/${activeClientId}/token-usage?${p.toString()}`, {
      credentials: "include",
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((j as { error?: string }).error ?? "Failed to load logs");
    setLogs((j as { logs: LogRow[] }).logs);
    setTotalLogs((j as { total: number }).total);
  }, [activeClientId, monthKey, page, limit, purpose]);

  const loadAll = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    setError(null);
    try {
      await loadSummary();
      await loadLogs();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [activeClientId, loadSummary, loadLogs]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setPage(1);
  }, [monthKey, purpose]);

  const shiftMonth = (delta: number) => {
    setMonthKey(format(addMonths(parsedMonth, delta), "yyyy-MM"));
  };

  const groupedLogs = useMemo<ContentUsageGroup[]>(() => {
    const map = new Map<string, ContentUsageGroup>();
    for (const row of logs) {
      const key = row.contentPieceId ?? "__unlinked__";
      const existing = map.get(key);
      if (existing) {
        existing.callCount += 1;
        existing.inputTokens += row.inputTokens;
        existing.outputTokens += row.outputTokens;
        existing.totalTokens += row.totalTokens;
        existing.totalCost += row.costEstimate;
        if (new Date(row.createdAt).getTime() > new Date(existing.latestCreatedAt).getTime()) {
          existing.latestCreatedAt = row.createdAt;
        }
        existing.rows.push(row);
        continue;
      }

      map.set(key, {
        key,
        contentPieceId: row.contentPieceId,
        contentPieceTitle: row.contentPieceTitle ?? "General / unlinked",
        callCount: 1,
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        totalTokens: row.totalTokens,
        totalCost: row.costEstimate,
        latestCreatedAt: row.createdAt,
        rows: [row],
      });
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.latestCreatedAt).getTime() - new Date(a.latestCreatedAt).getTime(),
    );
  }, [logs]);

  if (clientsLoading) {
    return <Text className="text-[var(--seo-mute)]">Loading…</Text>;
  }

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] p-8 text-center">
        <Text>Select a client from the navbar to view token usage.</Text>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-[var(--seo-accent-dim)] hover:underline">
          ← Dashboard
        </Link>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border border-red-200 bg-red-50/50 p-6">
        <Text className="text-red-900">{error}</Text>
        <Button className="mt-4" variant="secondary" onPress={() => void loadAll()}>
          Retry
        </Button>
      </Card>
    );
  }

  const totalPages = Math.max(1, Math.ceil(totalLogs / limit));

  return (
    <div className="flex flex-col gap-8 pb-12">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/settings" className="text-sm text-[var(--seo-accent-dim)] hover:underline">
            ← Settings
          </Link>
          <h1 className="seo-display mt-2 text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
            Token usage
          </h1>
          <Text className="mt-1 text-[var(--seo-mute)]">{activeClient?.name ?? "Workspace"}</Text>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] px-2 py-1">
          <Button variant="ghost" size="sm" className="px-2" onPress={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="size-5" />
          </Button>
          <span className="min-w-[10rem] text-center text-sm font-semibold">{monthLabel}</span>
          <Button variant="ghost" size="sm" className="px-2" onPress={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>

      {loading && !summary ? (
        <Text className="text-[var(--seo-mute)]">Loading usage…</Text>
      ) : summary ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border border-[var(--seo-border)] p-4 shadow-sm">
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Total tokens</Text>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--seo-ink)]">
                {summary.totalTokens.toLocaleString()}
              </p>
            </Card>
            <Card className="border border-[var(--seo-border)] p-4 shadow-sm">
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Total cost</Text>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--seo-ink)]">
                ${summary.totalCost.toFixed(4)}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border border-[var(--seo-border)] p-5 shadow-sm">
              <Text className="text-sm font-semibold text-[var(--seo-ink)]">By model</Text>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--seo-border)] text-left text-xs uppercase text-[var(--seo-mute)]">
                    <th className="py-2 pr-2">Model</th>
                    <th className="py-2 pr-2">Calls</th>
                    <th className="py-2 pr-2">Tokens</th>
                    <th className="py-2">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(summary.byModel).map(([model, v]) => (
                    <tr key={model} className="border-b border-[var(--seo-border)]/60">
                      <td className="py-2 font-mono text-xs">{model}</td>
                      <td className="py-2 tabular-nums">{v.callCount}</td>
                      <td className="py-2 tabular-nums">{v.tokens.toLocaleString()}</td>
                      <td className="py-2 tabular-nums">${v.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="border border-[var(--seo-border)] p-5 shadow-sm">
              <Text className="text-sm font-semibold text-[var(--seo-ink)]">By purpose</Text>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--seo-border)] text-left text-xs uppercase text-[var(--seo-mute)]">
                    <th className="py-2 pr-2">Purpose</th>
                    <th className="py-2 pr-2">Calls</th>
                    <th className="py-2 pr-2">Tokens</th>
                    <th className="py-2">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(summary.byPurpose)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([p, v]) => (
                      <tr key={p} className="border-b border-[var(--seo-border)]/60">
                        <td className="py-2">{p.replace(/_/g, " ")}</td>
                        <td className="py-2 tabular-nums">{v.callCount}</td>
                        <td className="py-2 tabular-nums">{v.tokens.toLocaleString()}</td>
                        <td className="py-2 tabular-nums">${v.cost.toFixed(4)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </Card>
          </div>

          <Card className="border border-[var(--seo-border)] p-5 shadow-sm">
            <Text className="text-sm font-semibold text-[var(--seo-ink)]">Daily usage ({monthLabel})</Text>
            <div className="mt-3 flex max-h-48 flex-wrap gap-2 overflow-y-auto text-xs">
              {summary.dailyUsage.map((d) => (
                <span
                  key={d.date}
                  className="rounded-md border border-[var(--seo-border)] bg-slate-50 px-2 py-1 tabular-nums text-[var(--seo-mute)]"
                  title={`$${d.cost.toFixed(4)}`}
                >
                  {d.date}: {d.tokens.toLocaleString()} tok
                </span>
              ))}
            </div>
          </Card>
        </>
      ) : null}

      <Card className="border border-[var(--seo-border)] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <div>
            <Text className="mb-1 text-xs font-medium text-[var(--seo-mute)]">Filter by purpose</Text>
            <select
              className="rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            >
              <option value="">All purposes</option>
              {purposeOptions.map((p) => (
                <option key={p} value={p}>
                  {p.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {groupedLogs.length === 0 ? (
            <Text className="text-sm text-[var(--seo-mute)]">No token usage entries for this filter.</Text>
          ) : (
            groupedLogs.map((group) => (
              <details
                key={group.key}
                className="rounded-lg border border-[var(--seo-border)] bg-white/80 p-3 open:bg-white"
              >
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--seo-ink)]">
                        {group.contentPieceId ? (
                          <Link
                            href={`/content/${group.contentPieceId}`}
                            className="text-[var(--seo-accent-dim)] hover:underline"
                          >
                            {group.contentPieceTitle}
                          </Link>
                        ) : (
                          group.contentPieceTitle
                        )}
                      </div>
                      <Text className="text-xs text-[var(--seo-mute)]">
                        {group.callCount} calls · latest {format(new Date(group.latestCreatedAt), "MMM d, HH:mm")}
                      </Text>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--seo-mute)]">
                      <span className="tabular-nums">In: {group.inputTokens.toLocaleString()}</span>
                      <span className="tabular-nums">Out: {group.outputTokens.toLocaleString()}</span>
                      <span className="font-semibold tabular-nums text-[var(--seo-ink)]">
                        Total: {group.totalTokens.toLocaleString()}
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--seo-ink)]">
                        Cost: ${group.totalCost.toFixed(4)}
                      </span>
                    </div>
                  </div>
                </summary>

                <div className="mt-3 overflow-x-auto rounded-md border border-[var(--seo-border)]/70">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--seo-border)] bg-slate-50/80 font-semibold uppercase text-[var(--seo-mute)]">
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Purpose</th>
                        <th className="px-3 py-2">Model</th>
                        <th className="px-3 py-2 text-right">In</th>
                        <th className="px-3 py-2 text-right">Out</th>
                        <th className="px-3 py-2 text-right">Out limit</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-right">Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.rows.map((row) => (
                        <tr key={row.id} className="border-b border-[var(--seo-border)]/60">
                          <td className="whitespace-nowrap px-3 py-2 text-[var(--seo-mute)]">
                            {format(new Date(row.createdAt), "MMM d, HH:mm")}
                          </td>
                          <td className="px-3 py-2">{row.purpose.replace(/_/g, " ")}</td>
                          <td className="px-3 py-2 font-mono">{row.model}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{row.inputTokens.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{row.outputTokens.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{row.maxTokensSent.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{row.totalTokens.toLocaleString()}</td>
                          <td className="px-3 py-2 text-right tabular-nums">${row.costEstimate.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--seo-mute)]">
          <span>
            Page {page} of {totalPages} · {totalLogs} entries · {groupedLogs.length} content groups on this page
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" isDisabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              isDisabled={page >= totalPages}
              onPress={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function TokenUsageSettingsPage() {
  return (
    <Suspense fallback={<Text className="text-[var(--seo-mute)]">Loading…</Text>}>
      <TokenUsagePageInner />
    </Suspense>
  );
}
