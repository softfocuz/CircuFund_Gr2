// Date helpers, identical to the frontend's src/utils/dates.js so due dates match.
// Calendar dates are "YYYY-MM-DD" strings, timestamps are ISO-8601 UTC strings,
// and "today" is always Philippine time (Asia/Manila).

const TIMEZONE = "Asia/Manila";

function toDate(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+08:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Today's date in the Philippines as "YYYY-MM-DD". */
function todayISO() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
}

function nowISO() {
  return new Date().toISOString();
}

const pad = (n) => String(n).padStart(2, "0");

/** Add `n` contribution intervals to a "YYYY-MM-DD" date. */
function addInterval(dateStr, frequency, n) {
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
function cycleDueDate(startDate, frequency, cycleNumber) {
  return addInterval(startDate, frequency, cycleNumber - 1);
}

function daysBetween(fromISO, toISO) {
  const a = toDate(fromISO);
  const b = toDate(toISO);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

module.exports = { TIMEZONE, todayISO, nowISO, addInterval, cycleDueDate, daysBetween };
