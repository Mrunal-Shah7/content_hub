"use client";

import { format, parse } from "date-fns";
import {
  Banknote,
  CheckCircle2,
  Cpu,
  Eye,
  FileStack,
  Sparkles,
} from "lucide-react";
import { MetricCard } from "@/components/dashboard/MetricCard";

export type DashboardMetricsDTO = {
  totalContentPieces: number;
  generatedThisMonth: number;
  pendingReview: number;
  approvedThisMonth: number;
  tokenUsageThisMonth: number;
  estimatedCostThisMonth: number;
};

type Props = {
  metrics: DashboardMetricsDTO;
  monthLabel: string;
};

export function MetricCardsGrid({ metrics, monthLabel }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <MetricCard
        icon={<FileStack className="size-5" strokeWidth={2} />}
        label="Total content pieces"
        value={metrics.totalContentPieces.toLocaleString()}
        sublabel="All time"
      />
      <MetricCard
        icon={<Sparkles className="size-5" strokeWidth={2} />}
        label="Generated this month"
        value={metrics.generatedThisMonth.toLocaleString()}
        sublabel={monthLabel}
      />
      <MetricCard
        icon={<Eye className="size-5" strokeWidth={2} />}
        label="Pending review"
        value={metrics.pendingReview.toLocaleString()}
        sublabel="Awaiting review"
        variant={metrics.pendingReview > 0 ? "attention" : "default"}
      />
      <MetricCard
        icon={<CheckCircle2 className="size-5" strokeWidth={2} />}
        label="Approved this month"
        value={metrics.approvedThisMonth.toLocaleString()}
        sublabel={monthLabel}
      />
      <MetricCard
        icon={<Cpu className="size-5" strokeWidth={2} />}
        label="Token usage (month)"
        value={metrics.tokenUsageThisMonth.toLocaleString()}
        sublabel="Tokens this month"
      />
      <MetricCard
        icon={<Banknote className="size-5" strokeWidth={2} />}
        label="Estimated cost (month)"
        value={`$${metrics.estimatedCostThisMonth.toFixed(4)}`}
        sublabel="Estimated cost this month"
      />
    </div>
  );
}

/** `monthKey` format `yyyy-MM` → display like "March 2026" */
export function formatMonthHeading(monthKey: string): string {
  const d = parse(`${monthKey}-01`, "yyyy-MM-dd", new Date());
  return format(d, "MMMM yyyy");
}
