"use client";

import { useState } from "react";
import { Button, Input, Label, TextArea } from "@heroui/react";
import type { ServiceDetail } from "@/types";

type Props = {
  index: number;
  value: ServiceDetail;
  onChange: (next: ServiceDetail) => void;
  onRemove: () => void;
};

function TagInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    const tag = draft.trim();
    if (!tag) return;
    if (value.includes(tag)) {
      setDraft("");
      return;
    }
    onChange([...value, tag]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            commit();
          }}
        />
        <Button type="button" variant="secondary" onPress={commit}>
          Add
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {value.map((tag, idx) => (
          <button
            key={`${tag}-${idx}`}
            type="button"
            className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-[var(--seo-ink)]"
            onClick={() => onChange(value.filter((_, i) => i !== idx))}
          >
            {tag} ×
          </button>
        ))}
      </div>
    </div>
  );
}

export function ServiceDetailCard({ index, value, onChange, onRemove }: Props) {
  const benefits = Array.isArray(value.keyBenefits) ? value.keyBenefits : [];
  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-[var(--seo-ink)]">Service {index + 1}</p>
        <Button size="sm" variant="secondary" onPress={onRemove}>
          Remove
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label>Service Name</Label>
          <Input
            value={value.name ?? ""}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder="e.g., SEO Audit"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Target Audience</Label>
          <Input
            value={value.targetAudience ?? ""}
            onChange={(e) => onChange({ ...value, targetAudience: e.target.value })}
            placeholder="Who is this service for?"
          />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1.5">
        <Label>Description</Label>
        <TextArea
          value={value.description ?? ""}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder="What does this service include?"
          className="min-h-[72px]"
        />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label>Price Range</Label>
          <Input
            value={value.priceRange ?? ""}
            onChange={(e) => onChange({ ...value, priceRange: e.target.value })}
            placeholder="e.g., $500/month, Starting at $299"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Key Benefits</Label>
          <TagInput
            value={benefits}
            onChange={(next) => onChange({ ...value, keyBenefits: next })}
            placeholder="Add benefits and press Enter"
          />
        </div>
      </div>
    </div>
  );
}
