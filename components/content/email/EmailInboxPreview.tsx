"use client";

type Props = {
  fromName: string;
  subject: string;
  previewText: string;
};

export function EmailInboxPreview({ fromName, subject, previewText }: Props) {
  return (
    <div className="rounded-xl border border-[var(--seo-border)] bg-white p-4 shadow-sm">
      <p className="text-xs text-[var(--seo-mute)]">From</p>
      <p className="text-sm font-semibold text-[var(--seo-ink)]">{fromName}</p>
      <p className="mt-2 text-sm font-semibold text-[var(--seo-ink)]">{subject}</p>
      <p className="truncate text-xs text-[var(--seo-mute)]">{previewText}</p>
      <p className="mt-1 text-[10px] text-[var(--seo-mute)]">Just now</p>
    </div>
  );
}
