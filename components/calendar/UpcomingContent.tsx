"use client";

import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { Text } from "@heroui/react";
import type { Platform } from "@prisma/client";
import type { CalendarEntry } from "@/components/calendar/types";

const platformEmoji: Record<Platform, string> = {
  WEBSITE: "🌐",
  LINKEDIN: "💼",
  INSTAGRAM: "📸",
  FACEBOOK: "📘",
  TWITTER: "🐦",
  REDDIT: "👽",
};

type Props = {
  items: CalendarEntry[];
};

export function UpcomingContent({ items }: Props) {
  const router = useRouter();

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/60 p-6">
        <Text className="text-sm text-[var(--seo-mute)]">No upcoming calendar entries in the next two months.</Text>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-[var(--seo-panel)] shadow-sm">
      <ul className="divide-y divide-[var(--seo-border)]">
        {items.map((item) => (
          <li
            key={item.id}
            className="cursor-pointer px-4 py-3 transition hover:bg-slate-50/70"
            onClick={() => {
              if (item.contentPieceId) router.push(`/content/${item.contentPieceId}`);
              else router.push("/calendar");
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-[var(--seo-ink)]">
                  {item.contentPiece?.title ?? item.notes ?? "Untitled planned entry"}
                </div>
                <div className="mt-0.5 text-xs text-[var(--seo-mute)]">
                  {format(parseISO(item.plannedDate), "EEE, MMM d")} · {item.platform}
                </div>
              </div>
              <span className="text-base" aria-hidden>{platformEmoji[item.platform]}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
