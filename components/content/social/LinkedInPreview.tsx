"use client";

import { countWords } from "@/components/content/social/previewUtils";

type Props = {
  clientName: string;
  industry?: string | null;
  text: string;
};

export function LinkedInPreview({ clientName, industry, text }: Props) {
  const chars = text.length;
  const lines = text.split("\n");
  return (
    <div className="mx-auto w-full max-w-[520px] rounded-2xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="size-10 rounded-full bg-[#0A66C2]/15" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--seo-ink)]">{clientName}</p>
          <p className="truncate text-xs text-[var(--seo-mute)]">{industry ?? "Professional services"} · 1d · 🌐</p>
        </div>
      </div>
      <div className="mt-3 space-y-1 text-sm text-[var(--seo-ink)]">
        {lines.map((line, idx) => (
          <p key={idx} className="whitespace-pre-wrap">
            {line.split(" ").map((w, i) => (
              <span key={`${idx}-${i}`} className={w.startsWith("#") ? "text-[#0A66C2]" : ""}>
                {w}
                {i < line.split(" ").length - 1 ? " " : ""}
              </span>
            ))}
          </p>
        ))}
      </div>
      <div className="mt-4 border-t border-[var(--seo-border)] pt-2 text-xs text-[var(--seo-mute)]">
        <span className="mr-3">👍 Like</span>
        <span className="mr-3">💬 Comment</span>
        <span className="mr-3">🔄 Repost</span>
        <span>✈️ Send</span>
      </div>
      <p className="mt-2 text-xs text-[var(--seo-mute)]">~{chars} characters · ~{countWords(text)} words</p>
    </div>
  );
}
