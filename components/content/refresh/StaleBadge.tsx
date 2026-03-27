"use client";

export function StaleBadge({ months }: { months: number }) {
  return (
    <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
      Stale · {months}m
    </span>
  );
}
