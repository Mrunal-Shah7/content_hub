"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Text } from "@heroui/react";
import type { ContentStatus } from "@prisma/client";

type Props = {
  clientId: string;
  pieceId: string;
  status: ContentStatus;
  changeRequestCount: number;
};

export function MemoryIndicator({ clientId, pieceId, status, changeRequestCount }: Props) {
  const [counts, setCounts] = useState<{ claims: number; prefs: number; topics: number } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (status !== "APPROVED") {
      setCounts(null);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    setLoaded(false);
    (async () => {
      try {
        const res = await fetch(
          `/api/clients/${clientId}/memory?contentPieceId=${encodeURIComponent(pieceId)}&limit=100`,
          { credentials: "include" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          memories: { category: string }[];
        };
        if (cancelled) return;
        let claims = 0;
        let prefs = 0;
        let topics = 0;
        for (const m of data.memories) {
          if (m.category === "CLAIMS_AND_STATS") claims++;
          else if (m.category === "CONTENT_PREFERENCES") prefs++;
          else if (m.category === "TOPICS_COVERED") topics++;
        }
        setCounts({ claims, prefs, topics });
        setLoaded(true);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, pieceId, status]);

  return (
    <div className="border-t border-[var(--seo-border)] px-4 py-3">
      <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Memory</Text>
      {status === "DRAFT" || status === "IN_REVIEW" ? (
        <Text className="mt-1 text-sm text-[var(--seo-mute)]">
          Memory extraction will run when this content is approved.
        </Text>
      ) : null}
      {status === "APPROVED" && loaded && counts ? (
        <Text className="mt-1 text-sm text-[var(--seo-ink)]">
          Memory extracted — {counts.claims} claim(s), {counts.prefs} preference(s), {counts.topics} topic(s).{" "}
          <Link href="/admin/memory" className="text-[var(--seo-accent-dim)] hover:underline">
            View memory
          </Link>
        </Text>
      ) : null}
      {status === "APPROVED" && !loaded ? (
        <Text className="mt-1 text-sm text-[var(--seo-mute)]">Loading memory summary…</Text>
      ) : null}
      {changeRequestCount > 0 ? (
        <Text className="mt-2 text-xs text-[var(--seo-mute)]">
          {changeRequestCount} change request{changeRequestCount === 1 ? "" : "s"} recorded — evaluated for
          preferences on approval.
        </Text>
      ) : null}
    </div>
  );
}
