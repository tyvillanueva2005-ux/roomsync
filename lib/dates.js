// Dates are kept as "YYYY-MM-DD" strings (like the database) and treated as
// calendar days, so time zones never shift a chore to the wrong day.

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Without a time zone (or with one that isn't recognized), uses the computer's own.
export function todayISO(now = new Date(), timeZone) {
  const options = { year: "numeric", month: "2-digit", day: "2-digit" };
  let format;
  try {
    format = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    format = new Intl.DateTimeFormat("en-US", options);
  }
  const part = Object.fromEntries(format.formatToParts(now).map((p) => [p.type, p.value]));
  return `${part.year}-${part.month}-${part.day}`;
}

function toUTC(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso, days) {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dayOfWeek(iso) {
  return toUTC(iso).getUTCDay();
}

// Whole days from a to b (negative if b is earlier).
export function daysBetween(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

export function isValidISODate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUTC(value).getTime())
    && toUTC(value).toISOString().slice(0, 10) === value;
}

// "Fri, Dec 12"
export function formatDate(iso) {
  return toUTC(iso).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
  });
}

// "today", "tomorrow", "in 3 days", "2 days ago"
export function relativeDay(iso, today) {
  const n = daysBetween(today, iso);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
