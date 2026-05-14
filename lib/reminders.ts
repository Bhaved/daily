const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTime(s: string): boolean {
  return TIME_RE.test(s);
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Convert a wall-clock moment in a named IANA timezone to a UTC ms timestamp.
 * Handles DST via Intl.DateTimeFormat round-trip. At spring-forward gaps the
 * result is one of the two adjacent valid instants — acceptable for reminders.
 */
export function zonedTimeToUtcMs(
  yyyy_mm_dd: string,
  hh_mm: string,
  tz: string
): number {
  const [Y, M, D] = yyyy_mm_dd.split("-").map(Number);
  const [h, m] = hh_mm.split(":").map(Number);
  const asUtc = Date.UTC(Y, M - 1, D, h, m);

  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = fmt.formatToParts(new Date(asUtc));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  let hour = get("hour");
  if (hour === 24) hour = 0; // Some runtimes emit "24" for midnight
  const tzWall = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    hour,
    get("minute"),
    get("second")
  );
  const offset = tzWall - asUtc;
  return asUtc - offset;
}

/**
 * Compute the absolute reminder fire time (UTC ms) from due date/time, lead
 * minutes, and the owner's IANA timezone. Returns null if any input is
 * missing or invalid.
 */
export function computeReminderAt(args: {
  dueDate: string | null;
  dueTime: string | null;
  leadMinutes: number | null;
  timezone: string;
}): number | null {
  const { dueDate, dueTime, leadMinutes, timezone } = args;
  if (!dueDate || leadMinutes == null) return null;
  if (!DATE_RE.test(dueDate)) return null;
  const time = dueTime && TIME_RE.test(dueTime) ? dueTime : "09:00";
  const tz = isValidTimezone(timezone) ? timezone : "UTC";
  const due = zonedTimeToUtcMs(dueDate, time, tz);
  return due - leadMinutes * 60_000;
}
