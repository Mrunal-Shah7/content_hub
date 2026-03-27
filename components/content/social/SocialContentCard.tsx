"use client";

import { formatDistanceToNow } from "date-fns";
import type { ContentStatus, ContentType } from "@prisma/client";
import { Button, Text } from "@heroui/react";

type Row = {
  id: string;
  title: string;
  type: ContentType;
  status: ContentStatus;
  qaPassed: boolean | null;
  assignedWriterName?: string | null;
  contentHtml?: string | null;
  updatedAt: string;
};

type Props = {
  row: Row;
  onEdit: (id: string) => void;
  onPreview: (id: string) => void;
  onDelete: (id: string) => void;
};

export function SocialContentCard({ row, onEdit, onPreview, onDelete }: Props) {
  const previewText = (row.contentHtml ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[var(--seo-ink)]">
          {row.type}
        </span>
        <span className="text-xs text-[var(--seo-mute)]">{formatDistanceToNow(new Date(row.updatedAt), { addSuffix: true })}</span>
      </div>
      <Text className="line-clamp-1 text-sm font-semibold text-[var(--seo-ink)]">{row.title}</Text>
      <Text className="mt-2 line-clamp-3 text-xs text-[var(--seo-mute)]">{previewText || "No content preview yet."}</Text>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2 py-0.5">{row.status}</span>
        <span className={`rounded-full px-2 py-0.5 ${row.qaPassed ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
          {row.qaPassed ? "QA pass" : "QA review"}
        </span>
        <span className="text-[var(--seo-mute)]">{row.assignedWriterName ?? "Unassigned"}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onPress={() => onEdit(row.id)}>Edit</Button>
        <Button size="sm" variant="secondary" onPress={() => onPreview(row.id)}>Preview</Button>
        <Button size="sm" className="bg-red-600 text-white" onPress={() => onDelete(row.id)}>Delete</Button>
      </div>
    </div>
  );
}
