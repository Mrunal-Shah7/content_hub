"use client";

import { Button, Input, Label, Text } from "@heroui/react";

type FeatureRow = { feature: string; benefit: string };

type Props = {
  value: FeatureRow[];
  onChange: (v: FeatureRow[]) => void;
};

export function ProductFeaturesInput({ value, onChange }: Props) {
  const rows = value.length ? value : [{ feature: "", benefit: "" }, { feature: "", benefit: "" }, { feature: "", benefit: "" }];
  return (
    <div className="space-y-2">
      <Label>Key Features</Label>
      <Text className="text-xs text-[var(--seo-mute)]">Format each feature with optional benefit.</Text>
      {rows.map((row, i) => (
        <div key={i} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
          <Input
            value={row.feature}
            onChange={(e) => {
              const next = [...rows];
              next[i] = { ...row, feature: e.target.value };
              onChange(next);
            }}
            placeholder="Feature"
          />
          <Input
            value={row.benefit}
            onChange={(e) => {
              const next = [...rows];
              next[i] = { ...row, benefit: e.target.value };
              onChange(next);
            }}
            placeholder="Benefit (optional)"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onPress={() => onChange(rows.filter((_, idx) => idx !== i))}
            isDisabled={rows.length <= 1}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onPress={() => onChange([...rows, { feature: "", benefit: "" }])}>
        Add Feature
      </Button>
    </div>
  );
}
