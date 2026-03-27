"use client";

type Props = {
  model: string | null | undefined;
  className?: string;
};

export function ModelBadge({ model, className }: Props) {
  const val = (model ?? "").toLowerCase();
  const isSonnet = val.includes("sonnet");
  const isHaiku = val.includes("haiku");
  const label = isSonnet ? "Sonnet" : isHaiku ? "Haiku" : model || "Unknown";
  const tone = isSonnet
    ? "bg-violet-100 text-violet-900"
    : isHaiku
      ? "bg-teal-100 text-teal-900"
      : "bg-slate-100 text-slate-800";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tone} ${className ?? ""}`}>
      {label}
    </span>
  );
}
