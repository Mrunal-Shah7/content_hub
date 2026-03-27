"use client";

import { Button, Input, Label, Text } from "@heroui/react";

type Props = {
  value: string[];
  onChange: (v: string[]) => void;
};

export function EmailSectionsInput({ value, onChange }: Props) {
  const rows = value.length ? value : ["", ""];
  return (
    <div className="space-y-2">
      <Label>Sections to Cover</Label>
      <Text className="text-xs text-[var(--seo-mute)]">Add section topics one by one.</Text>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            value={row}
            onChange={(e) => {
              const next = [...rows];
              next[i] = e.target.value;
              onChange(next);
            }}
            placeholder={`Section ${i + 1}`}
            className="flex-1"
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
      <Button type="button" variant="secondary" size="sm" onPress={() => onChange([...rows, ""])}>
        Add Section
      </Button>
    </div>
  );
}
