"use client";

import { Label, Text, TextArea } from "@heroui/react";

type Props = {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
};

export function AdditionalInstructions({ value, onChange, disabled }: Props) {
  return (
    <div className="mt-4 rounded-xl border border-[var(--seo-border)] bg-slate-50/40 p-4">
      <div className="mb-2">
        <Label>Additional Instructions</Label>
        <Text className="mt-1 text-xs text-[var(--seo-mute)]">
          Optional. These are overall directions for the piece (tone, constraints, must-include items).
        </Text>
      </div>
      <TextArea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="min-h-[96px]"
        placeholder="Any overall instructions for this content piece (e.g., 'Keep the tone conversational', 'Focus on small business audience')"
      />
    </div>
  );
}

