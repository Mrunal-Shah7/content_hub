"use client";

import { Label, Text } from "@heroui/react";

type Props = {
  model: string;
  maxTokens: number;
  onModelChange: (v: string) => void;
  onMaxTokensChange: (v: number) => void;
  disabled?: boolean;
};

export function PromptControls({
  model,
  maxTokens,
  onModelChange,
  onMaxTokensChange,
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex min-w-[12rem] flex-col gap-1.5">
        <Label>Model</Label>
        <select
          className="w-full max-w-sm rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm disabled:opacity-60"
          value={model}
          disabled={disabled}
          onChange={(e) => onModelChange(e.target.value)}
        >
          <option value="claude-sonnet-4-6">Claude Sonnet 4.6</option>
          <option value="claude-haiku-4-5-20251001">Claude Haiku 4.5</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Max output tokens</Label>
        <input
          type="number"
          className="w-40 rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm disabled:opacity-60"
          min={256}
          max={200000}
          value={maxTokens}
          disabled={disabled}
          onChange={(e) => onMaxTokensChange(Number(e.target.value))}
        />
        <Text className="text-xs text-[var(--seo-mute)]">
          Limits Claude&apos;s response length only. Prompt (input) tokens are billed separately.
        </Text>
      </div>
    </div>
  );
}
