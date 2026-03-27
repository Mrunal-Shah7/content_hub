"use client";

import Link from "next/link";
import { CalendarDays, KeyRound, MessageSquarePlus, Sparkles } from "lucide-react";

export function QuickActions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link
        href="/content/generate"
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--seo-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--seo-void)] shadow-sm transition hover:opacity-95"
      >
        <Sparkles className="size-4" strokeWidth={2} />
        Generate new content
      </Link>
      <Link
        href="/content/social/generate"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-4 py-2.5 text-sm font-medium text-[var(--seo-ink)] shadow-sm transition hover:bg-slate-50"
      >
        <MessageSquarePlus className="size-4" strokeWidth={2} />
        Quick social post
      </Link>
      <Link
        href="/calendar"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-4 py-2.5 text-sm font-medium text-[var(--seo-ink)] shadow-sm transition hover:bg-slate-50"
      >
        <CalendarDays className="size-4" strokeWidth={2} />
        View calendar
      </Link>
      <Link
        href="/keywords"
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--seo-border)] bg-[var(--seo-panel)] px-4 py-2.5 text-sm font-medium text-[var(--seo-ink)] shadow-sm transition hover:bg-slate-50"
      >
        <KeyRound className="size-4" strokeWidth={2} />
        Manage keywords
      </Link>
    </div>
  );
}
