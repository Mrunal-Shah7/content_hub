"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card, Text } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";
import { FullScreenLoadingOverlay } from "@/components/ui/FullScreenLoadingOverlay";

type ClientDetail = {
  id: string;
  name: string;
  websiteUrl: string;
  industry: string | null;
  targetAudience: string | null;
  contentRules: string | null;
  scrapeUrls: string[];
};

export default function SettingsClientPage() {
  const { activeClientId, activeClient } = useClientContext();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!activeClientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}`, { credentials: "include" });
      if (!res.ok) return;
      setClient((await res.json()) as ClientDetail);
    } finally {
      setLoading(false);
    }
  }, [activeClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!activeClientId) {
    return (
      <Card className="border border-dashed border-[var(--seo-border)] bg-[var(--seo-panel)]/60 p-8 text-center shadow-sm">
        <Text className="text-[var(--seo-mute)]">
          Select a client from the navbar to view workspace details.
        </Text>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <FullScreenLoadingOverlay show={loading && !client} message="Loading workspace…" />
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">
          Workspace
        </h1>
        <Text className="mt-1 text-[var(--seo-mute)]">
          Active client: <span className="font-medium text-[var(--seo-ink)]">{activeClient?.name}</span>
        </Text>
      </div>

      {client ? (
        <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
          <Card.Header className="flex flex-row flex-wrap items-center justify-between gap-3">
            <Card.Title>{client.name}</Card.Title>
            <Link
              href="/brand-voice"
              className="inline-flex rounded-lg border border-[var(--seo-border)] bg-slate-50 px-3 py-1.5 text-sm font-medium text-[var(--seo-ink)] shadow-sm hover:bg-slate-100"
            >
              Brand voice →
            </Link>
          </Card.Header>
          <Card.Content className="grid gap-4 sm:grid-cols-2">
            <div>
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Website</Text>
              <a
                href={client.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block text-[var(--seo-accent-dim)] hover:underline"
              >
                {client.websiteUrl}
              </a>
            </div>
            <div>
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Industry</Text>
              <Text className="mt-1">{client.industry ?? "—"}</Text>
            </div>
            <div className="sm:col-span-2">
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Target audience</Text>
              <Text className="mt-1">{client.targetAudience ?? "—"}</Text>
            </div>
            <div className="sm:col-span-2">
              <Text className="text-xs font-semibold uppercase text-[var(--seo-mute)]">Content rules</Text>
              <Text className="mt-1 whitespace-pre-wrap">{client.contentRules ?? "—"}</Text>
            </div>
          </Card.Content>
        </Card>
      ) : !loading ? (
        <Text className="text-[var(--seo-mute)]">Could not load client.</Text>
      ) : null}
    </div>
  );
}
