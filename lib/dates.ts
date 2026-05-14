import { format, parseISO, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";

export const DATE_FMT = "yyyy-MM-dd";

export function todayISO(): string {
  return format(new Date(), DATE_FMT);
}

export function toISO(d: Date): string {
  return format(d, DATE_FMT);
}

export function fromISO(s: string): Date {
  return parseISO(s);
}

export function monthBounds(monthISO: string): { from: string; to: string } {
  const d = parseISO(monthISO + "-01");
  return { from: format(startOfMonth(d), DATE_FMT), to: format(endOfMonth(d), DATE_FMT) };
}

export function shiftMonth(monthISO: string, delta: number): string {
  const d = parseISO(monthISO + "-01");
  const shifted = delta >= 0 ? addMonths(d, delta) : subMonths(d, -delta);
  return format(shifted, "yyyy-MM");
}

export function isValidISODate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseISO(s).getTime());
}
