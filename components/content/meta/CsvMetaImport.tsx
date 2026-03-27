"use client";

import { Button, Label, TextArea } from "@heroui/react";

export type MetaInputRow = {
  id: string;
  url: string;
  pageType: string;
  primaryKeyword: string;
};

type Props = {
  value: string;
  onValueChange: (v: string) => void;
  onImport: (rows: MetaInputRow[]) => void;
};

function toId() {
  return `row_${Math.random().toString(36).slice(2, 9)}`;
}

export function CsvMetaImport({ value, onValueChange, onImport }: Props) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>Paste CSV content</Label>
        <TextArea
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className="min-h-[180px] font-mono text-xs"
          placeholder="url,page_type,primary_keyword"
        />
      </div>
      <Button
        type="button"
        onPress={() => {
          const lines = value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (lines.length === 0) return;
          const header = lines[0].toLowerCase();
          const hasHeader = header.includes("url") && header.includes("primary_keyword");
          const rows = (hasHeader ? lines.slice(1) : lines)
            .map((line) => line.split(",").map((x) => x.trim()))
            .filter((parts) => parts.length >= 2)
            .map((parts) => ({
              id: toId(),
              url: parts[0] ?? "",
              pageType: parts[1] ?? "",
              primaryKeyword: parts[2] ?? "",
            }));
          onImport(rows);
        }}
      >
        Import rows
      </Button>
    </div>
  );
}
