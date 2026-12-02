import { formatLocalDateStr } from "./domain/time";

export function parseReferenceNow(refTimeParam: string | null): Date {
  if (!refTimeParam) return new Date();
  const parsed = new Date(refTimeParam);
  if (Number.isNaN(parsed.getTime())) {
    return new Date();
  }
  return parsed;
}

export function parseServiceDate(
  dateParam: string | null,
  fallbackNow: Date
): string {
  if (dateParam && dateParam.trim()) {
    return dateParam.trim();
  }
  return formatLocalDateStr(fallbackNow);
}
