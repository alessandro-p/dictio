/**
 * A day on the person's own calendar, as YYYY-MM-DD. Later days sort after
 * earlier ones.
 */
export type CalendarDate = string;

/** As parsed, calendar dates are in UTC, where every day is as long. */
const DAY_MS = 24 * 60 * 60 * 1000;

export function today(): CalendarDate {
  const now = new Date();
  return [
    String(now.getFullYear()),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** How many days before another a day was. */
export function daysBetween(earlier: CalendarDate, later: CalendarDate) {
  return (Date.parse(later) - Date.parse(earlier)) / DAY_MS;
}

const daysAgo = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "yesterday", "12 days ago". */
export function daysAgoText(date: CalendarDate, currentDate: CalendarDate) {
  // Travelling west, or putting the device's clock back, leaves it in the
  // future.
  const days = Math.max(0, daysBetween(date, currentDate));
  return daysAgo.format(-days, "day");
}
