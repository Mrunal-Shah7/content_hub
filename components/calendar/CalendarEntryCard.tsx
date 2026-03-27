"use client";

import { Edit3 } from "lucide-react";
import type { ContentStatus, Platform } from "@prisma/client";
import { ModelBadge } from "@/components/content/ModelBadge";
import type { CalendarEntry } from "@/components/calendar/types";

const platformTone: Record<Platform, string> = {
  WEBSITE: "border-blue-500 bg-blue-50/70",
  LINKEDIN: "border-indigo-600 bg-indigo-50/70",
  INSTAGRAM: "border-pink-500 bg-pink-50/70",
  FACEBOOK: "border-blue-700 bg-blue-100/70",
  TWITTER: "border-sky-500 bg-sky-50/70",
  REDDIT: "border-orange-500 bg-orange-50/70",
};

const statusDotTone: Record<ContentStatus, string> = {
  PLANNED: "bg-slate-400",
  GENERATING: "bg-blue-500",
  DRAFT: "bg-amber-500",
  IN_REVIEW: "bg-violet-500",
  APPROVED: "bg-emerald-500",
  PUBLISHED: "bg-teal-500",
};

type Props = {
  entry: CalendarEntry;
  onOpen: (entry: CalendarEntry) => void;
  onEdit: (entry: CalendarEntry) => void;
  onDragStart: (entry: CalendarEntry) => void;
  onDragEnd: () => void;
};

export function CalendarEntryCard({ entry, onOpen, onEdit, onDragStart, onDragEnd }: Props) {
  const title = entry.contentPiece?.title ?? entry.notes ?? "Untitled planned entry";
  const statusClass = entry.contentPiece ? statusDotTone[entry.contentPiece.status] : "bg-slate-400";

  return (
    <article
      draggable
      onDragStart={() => onDragStart(entry)}
      onDragEnd={onDragEnd}
      className={`group relative overflow-hidden cursor-grab rounded-md border-l-4 px-2 py-1.5 text-xs shadow-sm transition hover:shadow ${platformTone[entry.platform]}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(entry)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(entry);
        }
      }}
    >
      <button
        type="button"
        aria-label="Edit entry"
        className="absolute top-1 right-1 hidden rounded p-1 text-slate-500 hover:bg-white/80 hover:text-slate-800 group-hover:block"
        onClick={(e) => {
          e.stopPropagation();
          onEdit(entry);
        }}
      >
        <Edit3 className="size-3" />
      </button>
      <div className="pr-5 font-medium text-[var(--seo-ink)] line-clamp-2">{title}</div>
      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 pr-5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className={`inline-block size-2 rounded-full ${statusClass}`} />
          <span className="truncate text-[10px] uppercase tracking-wide text-[var(--seo-mute)]">{entry.platform}</span>
        </div>
        {entry.contentPiece?.modelUsed ? <ModelBadge model={entry.contentPiece.modelUsed} className="shrink-0" /> : null}
      </div>
    </article>
  );
}
