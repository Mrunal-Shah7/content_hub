"use client";

import { Text } from "@heroui/react";

type Props = {
  html: string;
  className?: string;
};

export function ContentViewer({ html, className }: Props) {
  return (
    <div
      className={
        className ??
        "seo-content-html max-w-none rounded-xl border border-[var(--seo-border)] bg-white p-6 text-[var(--seo-ink)] shadow-sm [&_h1]:mb-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:my-1 [&_p]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
      }
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function ContentViewerPlaceholder() {
  return (
    <Text className="rounded-xl border border-dashed border-[var(--seo-border)] bg-slate-50/80 p-8 text-center text-sm text-[var(--seo-mute)]">
      No HTML content yet.
    </Text>
  );
}
