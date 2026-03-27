"use client";

import { Card, Text } from "@heroui/react";
import type { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  label: string;
  value: string;
  sublabel: string;
  variant?: "default" | "attention";
};

export function MetricCard({ icon, label, value, sublabel, variant = "default" }: Props) {
  const surface =
    variant === "attention"
      ? "border-amber-200/90 bg-gradient-to-br from-amber-50/95 to-orange-50/50 shadow-amber-100/40"
      : "border-[var(--seo-border)] bg-[var(--seo-panel)]";

  return (
    <Card className={`border shadow-sm ${surface}`}>
      <Card.Content className="flex flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <span
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
              variant === "attention"
                ? "bg-amber-200/60 text-amber-950"
                : "bg-[var(--seo-accent)]/12 text-[var(--seo-accent-dim)]"
            }`}
            aria-hidden
          >
            {icon}
          </span>
        </div>
        <div>
          <Text className="text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">{label}</Text>
          <p className="seo-display mt-1 text-3xl font-bold tabular-nums tracking-tight text-[var(--seo-ink)]">
            {value}
          </p>
          <Text className="mt-1 text-xs text-[var(--seo-mute)]">{sublabel}</Text>
        </div>
      </Card.Content>
    </Card>
  );
}
