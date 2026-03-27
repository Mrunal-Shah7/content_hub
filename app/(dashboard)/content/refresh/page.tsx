"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { differenceInDays } from "date-fns";
import { Card, Text } from "@heroui/react";
import { toast } from "@heroui/react";
import { RefreshQueue } from "@/components/content/refresh/RefreshQueue";
import { useClientContext } from "@/components/providers/ClientProvider";

type QueueRow = {
  id: string;
  title: string;
  type: "BLOG" | "WEBPAGE" | "LINKEDIN" | "INSTAGRAM" | "FACEBOOK" | "TWITTER" | "REDDIT" | "META" | "EMAIL" | "PRODUCT";
  primaryKeyword: string | null;
  publishedUrl: string | null;
  status: "PLANNED" | "GENERATING" | "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED";
  updatedAt: string;
  daysSinceUpdate: number;
};

export default function ContentRefreshPage() {
  const router = useRouter();
  const { activeClientId, activeClient } = useClientContext();
  const [stale, setStale] = useState<QueueRow[]>([]);
  const [flagged, setFlagged] = useState<QueueRow[]>([]);

  const load = useCallback(async () => {
    if (!activeClientId) return;
    const res = await fetch(`/api/clients/${activeClientId}/content/refresh-queue`, { credentials: "include" });
    if (!res.ok) return;
    const j = (await res.json()) as { stale: QueueRow[]; flagged: QueueRow[] };
    setStale(j.stale);
    setFlagged(j.flagged);
  }, [activeClientId]);

  useEffect(() => {
    // Refresh queue is server-backed page state; load on mount/client change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (!activeClientId) return <Text className="p-8 text-[var(--seo-mute)]">Select a client first.</Text>;

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          Content Refresh — {activeClient?.name ?? "Workspace"}
        </h1>
        <Text className="text-sm text-[var(--seo-mute)]">Identify and refresh stale or underperforming published content.</Text>
      </div>

      <RefreshQueue
        stale={stale}
        flagged={flagged}
        onStart={(id) => router.push(`/content/${id}/refresh`)}
        onView={(id) => router.push(`/content/${id}`)}
        onUnflag={async (id) => {
          const res = await fetch(`/api/clients/${activeClientId}/content/${id}/flag-refresh`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ flag: false }),
          });
          if (!res.ok) {
            toast.danger("Failed to unflag.");
            return;
          }
          toast.success("Unflagged.");
          void load();
        }}
      />

      <Card className="border border-[var(--seo-border)] p-4">
        <Text className="text-sm font-semibold text-[var(--seo-ink)]">Recently refreshed</Text>
        {[...flagged]
          .filter((x) => differenceInDays(new Date(), new Date(x.updatedAt)) <= 30)
          .slice(0, 8)
          .map((row) => (
            <button
              type="button"
              key={row.id}
              className="mt-2 block w-full rounded border border-[var(--seo-border)] bg-slate-50 px-3 py-2 text-left text-sm hover:bg-slate-100"
              onClick={() => router.push(`/content/${row.id}`)}
            >
              {row.title} · {new Date(row.updatedAt).toLocaleDateString()}
            </button>
          ))}
        {!flagged.some((x) => differenceInDays(new Date(), new Date(x.updatedAt)) <= 30) ? (
          <Text className="mt-1 text-xs text-[var(--seo-mute)]">No refreshed pieces in the last 30 days.</Text>
        ) : null}
      </Card>
    </div>
  );
}
