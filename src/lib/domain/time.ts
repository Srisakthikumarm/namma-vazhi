import type { ServiceCalendar } from "../types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata UTC+05:30

export function isValidDateStr(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidTimeStr(timeStr: string): boolean {
  return TIME_RE.test(timeStr);
}

export function parseTimeMinutes(timeStr: string): number {
  const match = TIME_RE.exec(timeStr);
  if (!match) {
    throw new Error(`Invalid HH:mm time: ${timeStr}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function toLocalDateTime(
  serviceDate: string,
  timeStr: string,
  dayOffset = 0
): Date {
  const targetDate = dayOffset === 0 ? serviceDate : addDays(serviceDate, dayOffset);
  const [hh, mm] = timeStr.split(":").map((n) => n.padStart(2, "0"));
  return new Date(`${targetDate}T${hh}:${mm}:00+05:30`);
}

export function formatLocalDateStr(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const yy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function formatLocalTimeStr(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const hh = String(ist.getUTCHours()).padStart(2, "0");
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function doesCalendarOperateOnDate(
  calendar: ServiceCalendar,
  dateStr: string
): boolean {
  if (!isValidDateStr(dateStr)) return false;
  if (calendar.excludedDates.includes(dateStr)) return false;
  if (calendar.addedDates.includes(dateStr)) return true;
  if (dateStr < calendar.startDate || dateStr > calendar.endDate) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return calendar.daysOfWeek.includes(dow);
}
