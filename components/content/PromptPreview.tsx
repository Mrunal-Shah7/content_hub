"use client";

import { Label, Text, TextArea } from "@heroui/react";

type Props = {
  systemPrompt: string;
  userPrompt: string;
  model: string;
  maxTokens: number;
  onModelChange: (v: string) => void;
  onSystemChange: (v: string) => void;
  onUserChange: (v: string) => void;
  onMaxTokensChange: (v: number) => void;
  /** When true, fields are read-only (e.g. while assembling the prompt). */
  disabled?: boolean;
};

export function PromptPreview({
  systemPrompt,
  userPrompt,
  model,
  maxTokens,
  onModelChange,
  onSystemChange,
  onUserChange,
  onMaxTokensChange,
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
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
        <Label>Max tokens</Label>
        <input
          type="number"
          className="w-40 rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm disabled:opacity-60"
          min={256}
          max={200000}
          value={maxTokens}
          disabled={disabled}
          onChange={(e) => onMaxTokensChange(Number(e.target.value))}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>System prompt</Label>
        <TextArea
          value={systemPrompt}
          onChange={(e) => onSystemChange(e.target.value)}
          disabled={disabled}
          className="min-h-[12rem] font-mono text-sm leading-relaxed"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>User prompt</Label>
        <TextArea
          value={userPrompt}
          onChange={(e) => onUserChange(e.target.value)}
          disabled={disabled}
          className="min-h-[12rem] font-mono text-sm leading-relaxed"
        />
      </div>
    </div>
  );
}
