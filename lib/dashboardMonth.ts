import { eachDayOfInterval, endOfMonth, format, parse, startOfMonth } from "date-fns";

/** Parse optional `YYYY-MM` query; defaults to current calendar month. */
export function resolveDashboardMonth(monthParam: string | null | undefined): {
  monthStart: Date;
  monthEnd: Date;
  monthKey: string;
} {
  const base =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? parse(`${monthParam}-01`, "yyyy-MM-dd", new Date())
      : new Date();
  const monthStart = startOfMonth(base);
  const monthEnd = endOfMonth(base);
  return {
    monthStart,
    monthEnd,
    monthKey: format(monthStart, "yyyy-MM"),
  };
}

export function listDaysInMonth(monthStart: Date, monthEnd: Date): Date[] {
  return eachDayOfInterval({ start: monthStart, end: monthEnd });
}
