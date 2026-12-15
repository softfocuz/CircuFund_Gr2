// Date helpers. Calendar dates (due dates, schedules) are "YYYY-MM-DD" strings.
// Timestamps are ISO-8601 strings. Everything is displayed in Philippine time.

export const TIMEZONE = "Asia/Manila";

function toDate(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+08:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value) {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("en-PH", { timeZone: TIMEZONE, year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleString("en-PH", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function timeAgo(value) {
  const d = toDate(value);
  if (!d) return "";
  const seconds = Math.round((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

/** Today's date in the Philippines as "YYYY-MM-DD". */
export function todayISO() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
}

export function nowISO() {
  return new Date().toISOString();
}

function pad(n) {
  return String(n).padStart(2, "0");
}

/** Add `n` contribution intervals to a "YYYY-MM-DD" date. */
export function addInterval(dateStr, frequency, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (frequency === "monthly") {
    const total = m - 1 + n;
    const year = y + Math.floor(total / 12);
    const month = ((total % 12) + 12) % 12;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return `${year}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
  }
  const days = frequency === "weekly" ? 7 : 15;
  return new Date(Date.UTC(y, m - 1, d + days * n)).toISOString().slice(0, 10);
}

/** Due date of a 1-based contribution cycle. */
export function cycleDueDate(startDate, frequency, cycleNumber) {
  return addInterval(startDate, frequency, cycleNumber - 1);
}

export function daysBetween(fromISO, toISO) {
  const a = toDate(fromISO);
  const b = toDate(toISO);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function ageFrom(birthDate) {
  const d = toDate(birthDate);
  if (!d) return "";
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const beforeBirthday =
    today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}
