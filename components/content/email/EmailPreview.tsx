"use client";

import { EmailInboxPreview } from "@/components/content/email/EmailInboxPreview";

type Props = {
  clientName: string;
  subject: string;
  previewText: string;
  body: string;
};

export function EmailPreview({ clientName, subject, previewText, body }: Props) {
  const lines = body.split("\n").filter(Boolean);
  const ctaLine = lines.find((l) => /(book|register|start|get|buy|try|join|learn more)/i.test(l)) ?? "";
  return (
    <div className="mx-auto flex w-full max-w-[700px] flex-col gap-4">
      <EmailInboxPreview fromName={clientName} subject={subject || "Subject line"} previewText={previewText || "Preview text"} />
      <div className="mx-auto w-full max-w-[600px] rounded-xl border border-[var(--seo-border)] bg-white p-6 shadow-sm">
        <p className="text-xs uppercase tracking-wide text-[var(--seo-mute)]">{clientName}</p>
        <h3 className="mt-2 text-xl font-semibold text-[var(--seo-ink)]">{subject || "Subject line"}</h3>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-[var(--seo-ink)]">
          {lines.map((line, idx) => (
            <p key={idx}>{line}</p>
          ))}
        </div>
        {ctaLine ? (
          <div className="mt-6 text-center">
            <button
              type="button"
              className="rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)]"
            >
              {ctaLine.length > 36 ? "Take Action" : ctaLine}
            </button>
          </div>
        ) : null}
        <p className="mt-8 border-t border-[var(--seo-border)] pt-3 text-xs text-[var(--seo-mute)]">
          You received this email because you&apos;re subscribed to {clientName} updates. Unsubscribe.
        </p>
      </div>
    </div>
  );
}
