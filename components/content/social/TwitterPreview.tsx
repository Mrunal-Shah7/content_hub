"use client";

import { slugifyHandle, splitTwitterThread } from "@/components/content/social/previewUtils";

type Props = {
  clientName: string;
  text: string;
};

export function TwitterPreview({ clientName, text }: Props) {
  const handle = slugifyHandle(clientName);
  const tweets = splitTwitterThread(text);
  return (
    <div className="mx-auto w-full max-w-[520px] space-y-3">
      {tweets.map((tweet, idx) => {
        const chars = tweet.length;
        const over = chars > 280;
        return (
          <div key={idx} className="rounded-2xl border border-black/20 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
              <div className="size-9 rounded-full bg-black/10" />
              <p className="text-sm font-semibold text-[var(--seo-ink)]">{clientName}</p>
              <p className="text-xs text-[var(--seo-mute)]">@{handle}</p>
            </div>
            {tweets.length > 1 ? (
              <p className="mb-1 text-xs font-semibold text-[var(--seo-mute)]">
                Tweet {idx + 1}/{tweets.length}
              </p>
            ) : null}
            <p className="whitespace-pre-wrap text-sm text-[var(--seo-ink)]">{tweet}</p>
            <p className={`mt-2 text-xs font-medium ${over ? "text-red-600" : "text-emerald-700"}`}>
              {chars}/280 {over ? "· Over character limit!" : ""}
            </p>
            <div className="mt-3 flex gap-5 text-xs text-[var(--seo-mute)]">
              <span>💬 0</span>
              <span>🔁 0</span>
              <span>♥ 0</span>
              <span>↗</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
