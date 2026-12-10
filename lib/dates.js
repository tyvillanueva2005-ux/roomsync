// Dates are kept as "YYYY-MM-DD" strings (like the database) and treated as
// calendar days, so time zones never shift a chore to the wrong day.

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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
