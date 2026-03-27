"use client";

import { Input, TextArea } from "@heroui/react";

export type MetaResultRow = {
  url: string;
  meta_title: string;
  meta_description: string;
};

type Props = {
  rows: MetaResultRow[];
  onChange: (rows: MetaResultRow[]) => void;
};

export function MetaTagsResultsTable({ rows, onChange }: Props) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--seo-border)] bg-white shadow-sm">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-slate-50/80 text-xs uppercase tracking-wider text-[var(--seo-mute)]">
          <tr>
            <th className="px-3 py-2 text-left">URL</th>
            <th className="px-3 py-2 text-left">Meta Title</th>
            <th className="px-3 py-2 text-left">Title Length</th>
            <th className="px-3 py-2 text-left">Meta Description</th>
            <th className="px-3 py-2 text-left">Desc Length</th>
            <th className="px-3 py-2 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const tl = row.meta_title.length;
            const dl = row.meta_description.length;
            const titleOk = tl >= 50 && tl <= 60;
            const descOk = dl >= 150 && dl <= 160;
            return (
              <tr key={`${row.url}-${idx}`} className="border-t border-[var(--seo-border)]/80 align-top">
                <td className="px-3 py-2">{row.url}</td>
                <td className="px-3 py-2">
                  <Input
                    value={row.meta_title}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...row, meta_title: e.target.value };
                      onChange(next);
                    }}
                  />
                </td>
                <td className={`px-3 py-2 font-medium ${titleOk ? "text-emerald-700" : "text-red-700"}`}>{tl}</td>
                <td className="px-3 py-2">
                  <TextArea
                    value={row.meta_description}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx] = { ...row, meta_description: e.target.value };
                      onChange(next);
                    }}
                    className="min-h-[60px]"
                  />
                </td>
                <td className={`px-3 py-2 font-medium ${descOk ? "text-emerald-700" : "text-red-700"}`}>{dl}</td>
                <td className={`px-3 py-2 text-xs font-semibold ${titleOk && descOk ? "text-emerald-700" : "text-amber-700"}`}>
                  {titleOk && descOk ? "Ready" : "Needs review"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
