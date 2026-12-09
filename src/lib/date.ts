import { DATE_RANGE_OPTIONS, type DateRangePreset } from "@/lib/constants";

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDayUtc(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function endOfDayUtc(date: Date): Date {
  return new Date(startOfDayUtc(date).getTime() + DAY_MS - 1);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.max(1, Math.ceil((to.getTime() - from.getTime()) / DAY_MS));
}

export function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return value.toISOString().slice(0, 10);
}

export function parseDateInput(
  value: string | null | undefined,
  boundary: "start" | "end" = "start",
): Date | null {
  if (!value) return null;
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = isDateOnly ? new Date(`${value}T00:00:00.000Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return boundary === "end" ? endOfDayUtc(date) : startOfDayUtc(date);
}

export function resolvePresetRange(
  preset: DateRangePreset,
  fromInput?: string | null,
  toInput?: string | null,
): { from: Date; to: Date; label: string; days: number } {
  const now = new Date();
  const to = parseDateInput(toInput ?? null, "end") ?? endOfDayUtc(now);

  if (preset === "custom") {
    const from = parseDateInput(fromInput ?? null, "start") ?? startOfDayUtc(addDays(to, -29));
    const safeFrom = from > to ? startOfDayUtc(addDays(to, -29)) : from;
    return {
      from: safeFrom,
      to,
      label: `${formatRangeDate(safeFrom)} – ${formatRangeDate(to)}`,
      days: daysBetween(safeFrom, to),
    };
  }

  const option = DATE_RANGE_OPTIONS.find((item) => item.value === preset) ?? DATE_RANGE_OPTIONS[1];
  const from = startOfDayUtc(addDays(to, -(option.days - 1)));
  return {
    from,
    to,
    label: option.label,
    days: option.days,
  };
}

export function formatRangeDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatRangeLabel(from: Date, to: Date): string {
  return `${formatRangeDate(from)} – ${formatRangeDate(to)}`;
}

export function eachDay(from: Date, to: Date): string[] {
  const days: string[] = [];
  let cursor = startOfDayUtc(from);
  const end = startOfDayUtc(to);
  let guard = 0;
  while (cursor <= end && guard < 400) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function eachWeek(from: Date, to: Date): string[] {
  const weeks: string[] = [];
  let cursor = startOfDayUtc(from);
  const end = startOfDayUtc(to);
  let guard = 0;
  while (cursor <= end && guard < 80) {
    weeks.push(cursor.toISOString().slice(0, 10));
    cursor = addDays(cursor, 7);
    guard += 1;
  }
  return weeks;
}

export function previousPeriod(from: Date, to: Date): { from: Date; to: Date } {
  // Include both boundary milliseconds so N-day UTC ranges map cleanly to the preceding N-day UTC range.
  const duration = Math.max(DAY_MS, to.getTime() - from.getTime() + 1);
  return {
    from: new Date(from.getTime() - duration),
    to: new Date(from.getTime() - 1),
  };
}

export function isValidDateRange(from: Date, to: Date): boolean {
  return from.getTime() <= to.getTime();
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
