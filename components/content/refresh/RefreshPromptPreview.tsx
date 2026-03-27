"use client";

import { Label, TextArea } from "@heroui/react";

type Props = {
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  onSystemChange: (v: string) => void;
  onUserChange: (v: string) => void;
  onMaxTokensChange: (v: number) => void;
};

export function RefreshPromptPreview({
  systemPrompt,
  userPrompt,
  maxTokens,
  onSystemChange,
  onUserChange,
  onMaxTokensChange,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--seo-border)] bg-slate-50/50 p-3 text-xs text-[var(--seo-mute)]">
        Model: <span className="font-mono text-[var(--seo-ink)]">claude-sonnet-4-6</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Max Tokens</Label>
        <input
          type="number"
          value={maxTokens}
          onChange={(e) => onMaxTokensChange(Number(e.target.value))}
          className="w-44 rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2 text-sm"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>System Prompt</Label>
        <TextArea value={systemPrompt} onChange={(e) => onSystemChange(e.target.value)} className="min-h-[180px] font-mono text-xs" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>User Prompt</Label>
        <TextArea value={userPrompt} onChange={(e) => onUserChange(e.target.value)} className="min-h-[220px] font-mono text-xs" />
      </div>
    </div>
  );
}
