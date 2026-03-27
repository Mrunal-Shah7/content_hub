"use client";

import { Check, Minus, X } from "lucide-react";

type Props = {
  qaPassed: boolean | null;
  className?: string;
};

export function QAStatusBadge({ qaPassed, className = "" }: Props) {
  if (qaPassed === true) {
    return (
      <span
        className={`inline-flex text-emerald-600 ${className}`}
        title="QA passed"
        aria-label="QA passed"
      >
        <Check className="size-4" strokeWidth={2.5} />
      </span>
    );
  }
  if (qaPassed === false) {
    return (
      <span className={`inline-flex text-red-600 ${className}`} title="QA failed" aria-label="QA failed">
        <X className="size-4" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className={`inline-flex text-slate-400 ${className}`} title="QA not run" aria-label="QA not run">
      <Minus className="size-4" strokeWidth={2} />
    </span>
  );
}
