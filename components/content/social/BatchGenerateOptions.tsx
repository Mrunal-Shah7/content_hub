"use client";

type Props = {
  enabled: boolean;
  count: number;
  onEnabledChange: (v: boolean) => void;
  onCountChange: (v: number) => void;
};

export function BatchGenerateOptions({ enabled, count, onEnabledChange, onCountChange }: Props) {
  return (
    <div className="rounded-lg border border-[var(--seo-border)] bg-slate-50/70 p-3">
      <label className="flex items-center gap-2 text-sm font-medium text-[var(--seo-ink)]">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onEnabledChange(e.target.checked)}
        />
        Generate multiple variations
      </label>
      {enabled ? (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-[var(--seo-mute)]">Count (2-5)</span>
          <input
            type="number"
            min={2}
            max={5}
            value={count}
            onChange={(e) => onCountChange(Number(e.target.value))}
            className="w-20 rounded border border-[var(--seo-border)] bg-white px-2 py-1 text-sm"
          />
        </div>
      ) : null}
    </div>
  );
}
