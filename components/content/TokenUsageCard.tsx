"use client";

import { Card, Text } from "@heroui/react";

type BreakdownRow = {
  purpose: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number | null;
};

type Props = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costEstimate: number;
  model: string;
  /** Optional: max output tokens limit sent to Claude. */
  outputLimit?: number | null;
  /** When there were multiple API calls (e.g. plan + write), list per-step usage. */
  breakdown?: BreakdownRow[] | null;
};

const RATES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-sonnet-4-6": { input: 3.0, output: 15.0 },
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
};

function estimateParts(model: string, inputTokens: number, outputTokens: number) {
  const r = RATES_PER_MTOK[model];
  if (!r) return null;
  const inputCost = (inputTokens / 1_000_000) * r.input;
  const outputCost = (outputTokens / 1_000_000) * r.output;
  return { inputCost, outputCost };
}

export function TokenUsageCard({
  inputTokens,
  outputTokens,
  totalTokens,
  costEstimate,
  model,
  outputLimit,
  breakdown,
}: Props) {
  const showBreakdown = breakdown && breakdown.length > 1;
  const parts = estimateParts(model, inputTokens, outputTokens);

  return (
    <Card className="border border-[var(--seo-border)] bg-emerald-50/40 p-4 shadow-sm">
      <Text className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Token usage</Text>
      <Text className="mt-1 text-sm text-[var(--seo-ink)]">
        Model: <span className="font-mono text-xs">{model}</span>
        {showBreakdown ? (
          <span className="ml-1 text-xs font-normal text-[var(--seo-mute)]">
            ({breakdown.length} calls — see below)
          </span>
        ) : null}
      </Text>
      <ul className="mt-2 space-y-1 text-sm text-[var(--seo-mute)]">
        <li>
          <span className="font-medium text-[var(--seo-ink)]">📤 Input (prompt)</span>:{" "}
          <span className="tabular-nums">{inputTokens.toLocaleString()}</span>
          {parts ? (
            <span className="ml-2 text-xs tabular-nums text-[var(--seo-mute)]">— ${parts.inputCost.toFixed(4)}</span>
          ) : null}
        </li>
        <li>
          <span className="font-medium text-[var(--seo-ink)]">📥 Output (content)</span>:{" "}
          <span className="tabular-nums">{outputTokens.toLocaleString()}</span>
          {typeof outputLimit === "number" && outputLimit > 0 ? (
            <span className="ml-2 text-xs text-[var(--seo-mute)]">[limit was {outputLimit.toLocaleString()}]</span>
          ) : null}
          {parts ? (
            <span className="ml-2 text-xs tabular-nums text-[var(--seo-mute)]">— ${parts.outputCost.toFixed(4)}</span>
          ) : null}
        </li>
      </ul>
      {showBreakdown ? (
        <div className="mt-4 border-t border-emerald-200/80 pt-3">
          <Text className="text-xs font-semibold uppercase tracking-wider text-emerald-800">By step</Text>
          <ul className="mt-2 space-y-2 text-xs text-[var(--seo-mute)]">
            {breakdown.map((row, i) => (
              <li key={`${row.purpose}-${i}`} className="rounded-md bg-white/60 px-2 py-1.5">
                <span className="font-medium text-[var(--seo-ink)]">{row.purpose.replace(/_/g, " ")}</span>
                <span className="mx-1">·</span>
                <span className="font-mono">{row.model}</span>
                <span className="mx-1">·</span>
                {row.inputTokens.toLocaleString()} in / {row.outputTokens.toLocaleString()} out · {row.totalTokens.toLocaleString()} total
                {row.costEstimate != null ? (
                  <>
                    <span className="mx-1">·</span>~${row.costEstimate.toFixed(4)}
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-4 border-t border-emerald-300/70 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-emerald-950">Total tokens</span>
          <span className="text-base font-bold tabular-nums text-[var(--seo-ink)]">{totalTokens.toLocaleString()}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-sm text-[var(--seo-mute)]">
          <span>Total estimated cost</span>
          <span className="font-semibold tabular-nums text-[var(--seo-ink)]">${costEstimate.toFixed(4)}</span>
        </div>
      </div>
    </Card>
  );
}
