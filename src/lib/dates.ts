// Date helpers for the trip's time zone.
//
// The app is India-first: trips use dates without a time zone, while join/leave
// timestamps are stored as UTC instants. Comparing a UTC instant's date part
// directly would shift people who join or leave between 00:00 and 05:30 IST to
// the previous day. All membership comparisons therefore use Asia/Kolkata.

export const APP_TIME_ZONE = "Asia/Kolkata";

/** Convert a date input (`YYYY-MM-DD`) to the start of that day in IST. */
export function startOfDayIST(date: string): string {
  return new Date(`${date}T00:00:00+05:30`).toISOString();
}

/** Convert a date input (`YYYY-MM-DD`) to the end of that day in IST. */
export function endOfDayIST(date: string): string {
  return new Date(`${date}T23:59:59+05:30`).toISOString();
}

/** The calendar date (`YYYY-MM-DD`) of an ISO timestamp in the app time zone. */
export function isoDateInTimeZone(
  iso: string,
  timeZone: string = APP_TIME_ZONE
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * Default date for a new expense: today in IST, but never before the trip
 * starts. Using today (rather than the trip start date) means a member who
 * joined late is still included by default when they log a current expense.
 */
export function defaultExpenseDate(
  tripStartDate: string,
  now: string = new Date().toISOString()
): string {
  const today = isoDateInTimeZone(now);
  return today < tripStartDate ? tripStartDate : today;
}

/** Validate a `YYYY-MM-DD` date input (and that it represents a real day). */
export function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
