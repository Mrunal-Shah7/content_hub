"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Text } from "@heroui/react";
import { formatDistanceToNow } from "date-fns";
import type { BlogSubtype, ContentStatus, ContentType } from "@prisma/client";
import { ModelBadge } from "@/components/content/ModelBadge";
import { QAStatusBadge } from "@/components/content/QAStatusBadge";

export type RecentPieceRow = {
  id: string;
  title: string;
  type: ContentType;
  blogSubtype: BlogSubtype | null;
  status: ContentStatus;
  qaPassed: boolean | null;
  modelUsed?: string | null;
  assignedToName: string | null;
  primaryKeyword: string | null;
  updatedAt: string;
  createdAt: string;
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
  META: "bg-slate-200 text-slate-800",
};

function typeLabel(t: ContentType) {
  return t.replace(/_/g, " ");
}

type Props = {
  rows: RecentPieceRow[];
};

export function RecentContentTable({ rows }: Props) {
  const router = useRouter();

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/60 p-10 text-center">
        <Text className="text-[var(--seo-mute)]">No content pieces yet.</Text>
        <Text className="mt-2 text-sm text-[var(--seo-mute)]">
          Click <strong>Generate new content</strong> to get started.
        </Text>
        <Link
          href="/content/generate"
          className="mt-4 inline-flex rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)] shadow-sm transition hover:opacity-95"
        >
          Generate content
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--seo-border)] bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-[var(--seo-mute)]">
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-center">QA</th>
            <th className="px-4 py-3">Writer</th>
            <th className="px-4 py-3">Updated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className="cursor-pointer border-b border-[var(--seo-border)]/80 last:border-0 hover:bg-slate-50/80"
              onClick={() => router.push(`/content/${r.id}`)}
            >
              <td className="px-4 py-3 font-medium text-[var(--seo-accent-dim)]">
                <span className="hover:underline">{r.title}</span>
              </td>
              <td className="px-4 py-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${typeTone[r.type] ?? "bg-slate-100 text-slate-700"}`}
                >
                  {typeLabel(r.type)}
                  {r.type === "BLOG" && r.blogSubtype ? ` — ${r.blogSubtype.replace(/_/g, " ")}` : ""}
                </span>
                {r.modelUsed ? <ModelBadge model={r.modelUsed} className="ml-2" /> : null}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusTone[r.status] ?? "bg-slate-100 text-slate-700"}`}
                >
                  {r.status.replace(/_/g, " ")}
                </span>
              </td>
              <td className="px-4 py-3 text-center">
                <QAStatusBadge qaPassed={r.qaPassed} className="inline-flex justify-center" />
              </td>
              <td className="px-4 py-3 text-[var(--seo-mute)]">{r.assignedToName ?? "Unassigned"}</td>
              <td className="whitespace-nowrap px-4 py-3 text-[var(--seo-mute)]">
                {formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
