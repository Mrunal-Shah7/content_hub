"use client";

import Link from "next/link";
import { Card, Text } from "@heroui/react";
import { FormFieldConfigurator } from "@/components/settings/FormFieldConfigurator";
import { useClientContext } from "@/components/providers/ClientProvider";

export default function SettingsPage() {
  const { activeClient } = useClientContext();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="seo-display text-2xl font-semibold tracking-tight text-[var(--seo-ink)]">Settings</h1>
        <Text className="mt-1 text-[var(--seo-mute)]">
          Workspace preferences and client-scoped configuration.
        </Text>
      </div>

      <Card className="border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
        <Card.Header>
          <Card.Title>Active workspace</Card.Title>
          <Card.Description>
            {activeClient ? (
              <>
                You&apos;re working in <strong>{activeClient.name}</strong>. Open the workspace page for full client
                details and quick links.
              </>
            ) : (
              "No client selected — pick one from the navbar to enable client-scoped tools."
            )}
          </Card.Description>
        </Card.Header>
        <Card.Footer className="flex flex-wrap gap-3">
          <Link
            href="/settings/client"
            className="inline-flex rounded-lg border border-[var(--seo-border)] bg-slate-50 px-4 py-2 text-sm font-medium text-[var(--seo-ink)] shadow-sm transition hover:bg-slate-100"
          >
            Workspace details →
          </Link>
          {activeClient ? (
            <Link
              href="/settings/token-usage"
              className="inline-flex rounded-lg border border-[var(--seo-border)] bg-slate-50 px-4 py-2 text-sm font-medium text-[var(--seo-ink)] shadow-sm transition hover:bg-slate-100"
            >
              Token usage →
            </Link>
          ) : null}
        </Card.Footer>
      </Card>

      <FormFieldConfigurator />
    </div>
  );
}
