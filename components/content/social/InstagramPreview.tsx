"use client";

import { countWords } from "@/components/content/social/previewUtils";

type Props = {
  clientName: string;
  text: string;
};

export function InstagramPreview({ clientName, text }: Props) {
  const words = countWords(text);
  const collapsed = text.length > 125 ? `${text.slice(0, 125)}...more` : text;
  return (
    <div className="mx-auto w-full max-w-[520px] rounded-2xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-full bg-gradient-to-br from-pink-500/30 via-orange-400/30 to-purple-500/30" />
        <p className="text-sm font-semibold text-[var(--seo-ink)]">{clientName}</p>
      </div>
      <div className="mt-3 flex h-56 items-center justify-center rounded-xl bg-slate-100 text-sm text-[var(--seo-mute)]">
        Image Placeholder
      </div>
      <div className="mt-3 text-sm">
        <span className="mr-3">♡</span>
        <span className="mr-3">💬</span>
        <span className="mr-3">✈️</span>
        <span>🔖</span>
      </div>
      <p className="mt-3 text-sm text-[var(--seo-ink)]">
        <span className="font-semibold">{clientName}</span>{" "}
        {collapsed.split(" ").map((w, i, arr) => (
          <span key={i} className={w.startsWith("#") ? "text-[#0A66C2]" : ""}>
            {w}
            {i < arr.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
      <p className="mt-2 text-xs text-[var(--seo-mute)]">~{words} words</p>
    </div>
  );
}
