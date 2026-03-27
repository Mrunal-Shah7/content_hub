"use client";

import type { ContentType } from "@prisma/client";

const socialTypes: ContentType[] = ["LINKEDIN", "INSTAGRAM", "FACEBOOK", "TWITTER", "REDDIT"];

type Props = {
  value: ContentType;
  onChange: (next: ContentType) => void;
};

export function PlatformSelector({ value, onChange }: Props) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {socialTypes.map((t) => (
        <button
          key={t}
          type="button"
          className={`rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
            value === t
              ? "border-[var(--seo-accent)] bg-[var(--seo-accent)]/10 text-[var(--seo-ink)]"
              : "border-[var(--seo-border)] bg-white text-[var(--seo-mute)] hover:bg-slate-50"
          }`}
          onClick={() => onChange(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
