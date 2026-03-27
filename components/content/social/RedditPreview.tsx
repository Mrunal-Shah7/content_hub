"use client";

import { countWords, slugifyHandle } from "@/components/content/social/previewUtils";

type Props = {
  clientName: string;
  text: string;
  subreddit?: string | null;
};

export function RedditPreview({ clientName, text, subreddit }: Props) {
  const lines = text.split("\n").filter(Boolean);
  const title = lines[0] ?? "Post title";
  const body = lines.slice(1).join("\n").trim() || text;
  const words = countWords(text);
  return (
    <div className="mx-auto w-full max-w-[520px] rounded-2xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <p className="text-xs text-[var(--seo-mute)]">
        <span className="font-semibold text-[#FF4500]">r/{subreddit || "all"}</span> · Posted by u/{slugifyHandle(clientName)} · 1d ago
      </p>
      <p className="mt-2 text-base font-semibold text-[var(--seo-ink)]">{title}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--seo-ink)]">{body}</p>
      <div className="mt-3 flex gap-4 text-xs text-[var(--seo-mute)]">
        <span>⬆ 0 ⬇</span>
        <span>💬 0</span>
        <span>↗ Share</span>
      </div>
      <p className="mt-2 text-xs text-[var(--seo-mute)]">~{words} words</p>
    </div>
  );
}
