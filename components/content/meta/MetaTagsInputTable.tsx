"use client";

import { Button, Input } from "@heroui/react";
import type { MetaInputRow } from "@/components/content/meta/CsvMetaImport";

type Props = {
  rows: MetaInputRow[];
  onChange: (rows: MetaInputRow[]) => void;
};

export function MetaTagsInputTable({ rows, onChange }: Props) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--seo-border)] bg-white shadow-sm">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-slate-50/80 text-xs uppercase tracking-wider text-[var(--seo-mute)]">
          <tr>
            <th className="px-3 py-2 text-left">#</th>
            <th className="px-3 py-2 text-left">URL / Page Path</th>
            <th className="px-3 py-2 text-left">Page Type</th>
            <th className="px-3 py-2 text-left">Primary Keyword</th>
            <th className="px-3 py-2 text-left">Remove</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.id} className="border-t border-[var(--seo-border)]/80">
              <td className="px-3 py-2">{idx + 1}</td>
              <td className="px-3 py-2">
                <Input
                  value={row.url}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx] = { ...row, url: e.target.value };
                    onChange(next);
                  }}
                  placeholder="/about or https://example.com/about"
                />
              </td>
              <td className="px-3 py-2">
                <select
                  className="w-full rounded-lg border border-[var(--seo-border)] bg-white px-3 py-2"
                  value={row.pageType}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx] = { ...row, pageType: e.target.value };
                    onChange(next);
                  }}
                >
                  <option value="">—</option>
                  {["homepage", "service", "landing", "about", "contact", "pricing", "blog", "product", "other"].map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </td>
              <td className="px-3 py-2">
                <Input
                  value={row.primaryKeyword}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx] = { ...row, primaryKeyword: e.target.value };
                    onChange(next);
                  }}
                  placeholder="Primary keyword"
                />
              </td>
              <td className="px-3 py-2">
                <Button size="sm" variant="secondary" onPress={() => onChange(rows.filter((r) => r.id !== row.id))}>
                  X
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
