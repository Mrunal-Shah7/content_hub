"use client";

import { Text } from "@heroui/react";
import type { GapAnalysisResult } from "@/types";

export function GapAnalysisDisplay({ analysis }: { analysis: GapAnalysisResult }) {
  const effortTone =
    analysis.effort_level === "light"
      ? "bg-emerald-100 text-emerald-900"
      : analysis.effort_level === "moderate"
        ? "bg-amber-100 text-amber-900"
        : "bg-red-100 text-red-900";
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--seo-border)] bg-white p-4">
        <Text className="text-sm text-[var(--seo-ink)]">{analysis.summary}</Text>
        <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${effortTone}`}>
          {analysis.effort_level.toUpperCase()}
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <Text className="mb-2 text-xs font-semibold uppercase text-amber-900">Issues</Text>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {analysis.content_issues.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <Text className="mb-2 text-xs font-semibold uppercase text-emerald-900">Additions</Text>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {analysis.recommended_additions.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
        <section className="rounded-xl border border-red-200 bg-red-50/40 p-4">
          <Text className="mb-2 text-xs font-semibold uppercase text-red-900">Removals</Text>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {analysis.recommended_removals.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </section>
        <section className="rounded-xl border border-[var(--seo-border)] bg-white p-4">
          <Text className="mb-2 text-xs font-semibold uppercase text-[var(--seo-mute)]">Missing Keywords</Text>
          <div className="flex flex-wrap gap-2">
            {analysis.missing_keywords.map((k) => (
              <span key={k} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{k}</span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
