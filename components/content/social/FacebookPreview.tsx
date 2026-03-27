"use client";

import { countWords } from "@/components/content/social/previewUtils";

type Props = {
  clientName: string;
  text: string;
};

export function FacebookPreview({ clientName, text }: Props) {
  const words = countWords(text);
  return (
    <div className="mx-auto w-full max-w-[520px] rounded-2xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="size-10 rounded-full bg-[#1877F2]/15" />
        <div>
          <p className="text-sm font-semibold text-[var(--seo-ink)]">{clientName}</p>
          <p className="text-xs text-[var(--seo-mute)]">1d · 🌐</p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--seo-ink)]">
        {text.split(" ").map((w, i, arr) => (
          <span key={i} className={w.startsWith("#") ? "text-[#1877F2]" : ""}>
            {w}
            {i < arr.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
      <div className="mt-4 border-t border-[var(--seo-border)] pt-2 text-xs text-[var(--seo-mute)]">
        <span className="mr-4">👍 Like</span>
        <span className="mr-4">💬 Comment</span>
        <span>↗ Share</span>
      </div>
      <p className="mt-2 text-xs text-[var(--seo-mute)]">~{words} words</p>
    </div>
  );
}
