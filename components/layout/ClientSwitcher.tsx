"use client";

import { Button, Dropdown, Text } from "@heroui/react";
import { useClientContext } from "@/components/providers/ClientProvider";

export function ClientSwitcher() {
  const { clients, loading, error, activeClient, setActiveClientId } = useClientContext();

  if (loading) {
    return (
      <Button
        variant="secondary"
        isDisabled
        className="min-w-[10rem] justify-between gap-2 border border-[var(--seo-border)] bg-slate-50 px-3 py-1.5 text-[var(--seo-mute)] shadow-sm"
      >
        <span className="truncate text-sm">Loading clients…</span>
        <Chevron />
      </Button>
    );
  }

  if (error) {
    return (
      <div className="flex min-w-[10rem] flex-col items-start gap-0.5">
        <Button
          variant="secondary"
          isDisabled
          className="w-full justify-between gap-2 border border-red-200 bg-red-50 px-3 py-1.5 text-red-700 shadow-sm"
        >
          <span className="truncate text-sm">Clients unavailable</span>
          <Chevron />
        </Button>
        <Text className="max-w-[14rem] text-xs text-red-600">{error}</Text>
      </div>
    );
  }

  if (clients.length === 0) {
    return (
      <Button
        variant="secondary"
        isDisabled
        className="min-w-[10rem] justify-between gap-2 border border-[var(--seo-border)] bg-slate-50 px-3 py-1.5 text-[var(--seo-mute)] shadow-sm"
      >
        <span className="truncate text-sm">No clients assigned</span>
        <Chevron />
      </Button>
    );
  }

  const label = activeClient?.name ?? "Select Client";

  return (
    <Dropdown.Root>
      <Dropdown.Trigger className="flex min-w-[10rem] max-w-[15rem] items-center justify-between gap-2 rounded-lg border border-[var(--seo-border)] bg-slate-50 px-3 py-1.5 text-sm font-medium text-[var(--seo-ink)] shadow-sm outline-none transition hover:bg-slate-100">
        <span className="truncate">{label}</span>
        <Chevron />
      </Dropdown.Trigger>
      <Dropdown.Popover className="min-w-[12rem]">
        <Dropdown.Menu aria-label="Select client workspace">
          {clients.map((c) => (
            <Dropdown.Item key={c.id} onPress={() => setActiveClientId(c.id)}>
              <span className={c.id === activeClient?.id ? "font-semibold text-[var(--seo-accent-dim)]" : ""}>
                {c.name}
              </span>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown.Root>
  );
}

function Chevron() {
  return (
    <svg
      aria-hidden
      className="size-4 shrink-0 opacity-60"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
    </svg>
  );
}
