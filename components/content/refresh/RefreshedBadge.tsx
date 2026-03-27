"use client";

export function RefreshedBadge({ label }: { label?: string }) {
  return (
    <span className="inline-flex rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-semibold text-cyan-900">
      {label ?? "REFRESHED"}
    </span>
  );
}
