"use client";

import { Card, Chip, Text } from "@heroui/react";
import type { PromptOutline } from "@/types";

type Props = {
  outline: PromptOutline | null;
  loading?: boolean;
};

export function ContentOutline({ outline, loading }: Props) {
  if (loading) {
    return (
      <Text className="text-sm text-[var(--seo-mute)]">Loading content outline…</Text>
    );
  }
  if (!outline) {
    return (
      <Text className="text-sm text-[var(--seo-mute)]">Run &quot;Refresh prompt&quot; to load the outline.</Text>
    );
  }

  const bc = outline.businessContextSummary;
  const mem = outline.memoryApplied;

  return (
    <div className="flex flex-col gap-4">
      <Card className="border border-[var(--seo-border)] bg-white/80 p-4 shadow-sm">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
          Content brief
        </Text>
        <div className="flex flex-wrap gap-2">
          <Chip size="sm" variant="flat" color="primary">
            {outline.contentType}
            {outline.blogSubtype ? ` — ${outline.blogSubtype}` : ""}
            {outline.pageType ? ` — ${outline.pageType}` : ""}
          </Chip>
        </div>
        <Text className="mt-2 text-sm text-[var(--seo-ink)]">
          <span className="font-medium">Template:</span> {outline.templateName}
        </Text>
        {outline.primaryKeyword ? (
          <Text className="mt-1 text-sm">
            <span className="font-medium">Primary keyword:</span> {outline.primaryKeyword}
          </Text>
        ) : null}
        {outline.wordCountTarget != null ? (
          <Text className="mt-1 text-sm">
            <span className="font-medium">Word count target:</span> {outline.wordCountTarget.toLocaleString()}
          </Text>
        ) : null}
        {outline.formFieldSummary.length > 0 ? (
          <ul className="mt-3 space-y-1 border-t border-[var(--seo-border)] pt-3 text-sm">
            {outline.formFieldSummary.map((f) => (
              <li key={f.key}>
                <span className="font-medium text-[var(--seo-ink)]">{f.label}:</span>{" "}
                <span className="text-[var(--seo-mute)]">{f.value}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      {outline.brandVoiceSummary ? (
        <Card className="border border-[var(--seo-border)] bg-white/80 p-4 shadow-sm">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
            Brand voice
          </Text>
          <div className="grid gap-1 text-sm">
            <div>
              <span className="font-medium">Tone:</span> {outline.brandVoiceSummary.tone || "—"}
            </div>
            <div>
              <span className="font-medium">Person:</span> {outline.brandVoiceSummary.person || "—"}
            </div>
            <div>
              <span className="font-medium">Style:</span> {outline.brandVoiceSummary.sentenceStyle || "—"}
            </div>
            {outline.brandVoiceSummary.keyVocabulary.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="text-xs font-medium text-[var(--seo-mute)]">Key vocabulary:</span>
                {outline.brandVoiceSummary.keyVocabulary.map((w) => (
                  <Chip key={w} size="sm" variant="bordered">
                    {w}
                  </Chip>
                ))}
              </div>
            ) : null}
            {outline.brandVoiceSummary.wordsToAvoid.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="text-xs font-medium text-red-700">Words to avoid:</span>
                {outline.brandVoiceSummary.wordsToAvoid.map((w) => (
                  <Chip key={w} size="sm" variant="flat" className="bg-red-50 text-red-900">
                    {w}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      {bc && bc.hasFullContext ? (
        <details className="rounded-lg border border-[var(--seo-border)] bg-white/80 p-3">
          <summary className="cursor-pointer text-sm font-medium text-[var(--seo-ink)]">
            Business context (summary)
          </summary>
          <div className="mt-3 space-y-2 text-sm">
            {bc.services.length > 0 ? (
              <div>
                <span className="font-medium">Services:</span> {bc.services.join(", ")}
              </div>
            ) : null}
            {bc.usps.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {bc.usps.map((u) => (
                  <Chip key={u} size="sm" variant="flat">
                    {u}
                  </Chip>
                ))}
              </div>
            ) : null}
            {bc.stats.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {bc.stats.map((s) => (
                  <Chip key={s} size="sm" variant="flat" color="secondary">
                    {s}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        </details>
      ) : null}

      <Card className="border border-[var(--seo-border)] bg-emerald-50/40 p-4 shadow-sm">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-900">
          Client memory applied
        </Text>
        {mem.claimsCount + mem.preferences.length + mem.topicsCount === 0 ? (
          <Text className="text-sm text-[var(--seo-mute)]">
            No client memory yet — this is early content for this client.
          </Text>
        ) : (
          <ul className="list-inside list-disc space-y-1 text-sm text-emerald-950">
            <li>
              Claims to avoid repeating: {mem.claimsCount} past claim{mem.claimsCount === 1 ? "" : "s"} loaded
            </li>
            {mem.preferences.length > 0 ? (
              <li>
                Preferences: {mem.preferences.map((p) => `✓ ${p}`).join(" · ")}
              </li>
            ) : (
              <li>No preferences on file yet.</li>
            )}
            <li>
              Topics covered: {mem.topicsCount} past topic{mem.topicsCount === 1 ? "" : "s"} loaded — a different
              angle will be used
            </li>
          </ul>
        )}
      </Card>

      {outline.structure && outline.structure.length > 0 && outline.structureType ? (
        <Card className="border border-[var(--seo-border)] bg-white/80 p-4 shadow-sm">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
            {outline.structureType === "htags" ? "H-tag outline" : "Page sections"}
          </Text>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--seo-ink)]">
            {outline.structure.map((line, i) => (
              <li key={i} className={line.trim().startsWith("→ NOTE:") || line.includes("→ NOTE:") ? "text-[var(--seo-mute)]" : ""}>
                {line.replace(/<[^>]+>/g, "")}
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {outline.additionalInstructions?.trim() ? (
        <Card className="border border-[var(--seo-border)] bg-white/80 p-4 shadow-sm">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--seo-mute)]">
            Additional instructions
          </Text>
          <Text className="text-sm text-[var(--seo-ink)]">{outline.additionalInstructions}</Text>
        </Card>
      ) : null}
    </div>
  );
}
