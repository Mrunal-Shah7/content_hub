"use client";

import { useEffect, useRef } from "react";

type Props = {
  beforeHtml: string;
  afterHtml: string;
};

export function RefreshComparison({ beforeHtml, afterHtml }: Props) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const l = leftRef.current;
    const r = rightRef.current;
    if (!l || !r) return;
    let syncing = false;
    const sync = (from: HTMLDivElement, to: HTMLDivElement) => {
      if (syncing) return;
      syncing = true;
      to.scrollTop = from.scrollTop;
      syncing = false;
    };
    const onL = () => sync(l, r);
    const onR = () => sync(r, l);
    l.addEventListener("scroll", onL);
    r.addEventListener("scroll", onR);
    return () => {
      l.removeEventListener("scroll", onL);
      r.removeEventListener("scroll", onR);
    };
  }, []);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-[var(--seo-border)] bg-white p-3">
        <p className="mb-2 text-sm font-semibold text-[var(--seo-ink)]">Before (Original)</p>
        <div ref={leftRef} className="max-h-[60vh] overflow-y-auto rounded border border-[var(--seo-border)] p-3 prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: beforeHtml }} />
      </section>
      <section className="rounded-xl border border-[var(--seo-border)] bg-white p-3">
        <p className="mb-2 text-sm font-semibold text-[var(--seo-ink)]">After (Refreshed)</p>
        <div ref={rightRef} className="max-h-[60vh] overflow-y-auto rounded border border-[var(--seo-border)] p-3 prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: afterHtml }} />
      </section>
    </div>
  );
}
