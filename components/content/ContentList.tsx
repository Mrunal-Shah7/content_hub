"use client";

import { useRouter } from "next/navigation";
import { differenceInMonths } from "date-fns";
import { Button, Text } from "@heroui/react";
import type { ContentStatus, ContentType } from "@prisma/client";
import { ModelBadge } from "@/components/content/ModelBadge";
import { QAStatusBadge } from "@/components/content/QAStatusBadge";
import { RefreshedBadge } from "@/components/content/refresh/RefreshedBadge";
import { StaleBadge } from "@/components/content/refresh/StaleBadge";

export type ContentListRow = {
  id: string;
  title: string;
  type: ContentType;
  blogSubtype: string | null;
  status: ContentStatus;
  primaryKeyword: string | null;
  createdAt: string;
  updatedAt: string;
  assignedWriterName?: string | null;
  qaPassed?: boolean | null;
  modelUsed?: string | null;
  isRefresh?: boolean;
};

const statusTone: Partial<Record<ContentStatus, string>> = {
  PLANNED: "bg-slate-200 text-slate-800",
  GENERATING: "bg-blue-100 text-blue-900",
  DRAFT: "bg-amber-100 text-amber-950",
  IN_REVIEW: "bg-violet-100 text-violet-900",
  APPROVED: "bg-emerald-100 text-emerald-900",
  PUBLISHED: "bg-teal-200 text-teal-950",
};

const typeTone: Partial<Record<ContentType, string>> = {
  BLOG: "bg-orange-100 text-orange-900",
  WEBPAGE: "bg-cyan-100 text-cyan-900",
  LINKEDIN: "bg-blue-100 text-blue-900",
  INSTAGRAM: "bg-pink-100 text-pink-900",
  FACEBOOK: "bg-indigo-100 text-indigo-900",
  TWITTER: "bg-sky-100 text-sky-900",
  REDDIT: "bg-orange-100 text-orange-900",
  META: "bg-slate-200 text-slate-800",
};

function typeLabel(t: ContentType) {
  return t.replace(/_/g, " ");
}

type Props = {
  rows: ContentListRow[];
  loading?: boolean;
  onDelete: (id: string) => void;
  onToggleRefresh?: (id: string, nextFlag: boolean) => void;
};

export function ContentList({ rows, loading, onDelete, onToggleRefresh }: Props) {
  const router = useRouter();
  if (loading) {
    return <Text className="text-[var(--seo-mute)]">Loading content…</Text>;
  }

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/60 p-10 text-center">
        <Text className="text-[var(--seo-mute)]">No content pieces yet.</Text>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--seo-border)] bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-center">QA</th>
            <th className="px-4 py-3">Writer</th>
            <th className="px-4 py-3">Keyword</th>
            <th className="px-4 py-3">Updated</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            (() => {
              const staleMonths = Math.max(0, differenceInMonths(new Date(), new Date(r.updatedAt)));
              const isStale = staleMonths >= 12;
              return (
            <tr
              key={r.id}
              className="cursor-pointer border-b border-[var(--seo-border)]/80 last:border-0 hover:bg-slate-50/80"
              onClick={() => router.push(`/content/${r.id}`)}
            >
              <td className="px-4 py-3 font-medium text-[var(--seo-ink)]">{r.title}</td>
              <td className="px-4 py-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${typeTone[r.type] ?? "bg-[var(--seo-accent)]/15 text-[var(--seo-accent-dim)]"}`}
                >
                  {typeLabel(r.type)}
                </span>
                {r.modelUsed ? <ModelBadge model={r.modelUsed} className="ml-2" /> : null}
                {isStale ? <span className="ml-2"><StaleBadge months={staleMonths} /></span> : null}
                {r.isRefresh ? <span className="ml-2"><RefreshedBadge /></span> : null}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusTone[r.status] ?? "bg-slate-100 text-slate-700"}`}
                >
                  {r.status.replace(/_/g, " ")}
                </span>
              </td>
              <td className="px-4 py-3 text-center">
                <QAStatusBadge qaPassed={r.qaPassed ?? null} className="mx-auto justify-center" />
              </td>
              <td className="max-w-[120px] truncate px-4 py-3 text-sm text-[var(--seo-mute)]">
                {r.assignedWriterName ?? "—"}
              </td>
              <td className="max-w-[140px] truncate px-4 py-3 text-[var(--seo-mute)]">
                {r.primaryKeyword ?? "—"}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-[var(--seo-mute)]">
                {new Date(r.updatedAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                  {onToggleRefresh && (r.status === "PUBLISHED" || r.status === "APPROVED") ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => onToggleRefresh(r.id, !Boolean(r.isRefresh))}
                    >
                      {r.isRefresh ? "Unflag" : "Flag Refresh"}
                    </Button>
                  ) : null}
                  <Button size="sm" variant="secondary" className="text-red-700" onPress={() => onDelete(r.id)}>
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
              );
            })()
          ))}
        </tbody>
      </table>
    </div>
  );
}
