import { TIMEZONE } from "./config";
import type { WeekBucket } from "@/db/schema";

export const WEEKS: WeekBucket[] = ["W1", "W2", "W3", "W4"];

/** W1 = days 1-7, W2 = 8-14, W3 = 15-21, W4 = 22-end of month. */
export function weekBucketForDay(day: number): WeekBucket {
  if (day <= 7) return "W1";
  if (day <= 14) return "W2";
  if (day <= 21) return "W3";
  return "W4";
}

/** "2026-12-04" -> "W1" */
export function weekBucketForDate(isoDate: string): WeekBucket {
  return weekBucketForDay(Number(isoDate.slice(8, 10)));
}

/** Today's date parts in Manila time. */
export function nowInManila(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function todayIso() {
  const { year, month, day } = nowInManila();
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function monthRange(year: number, month: number) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: `${year}-${pad(month)}-01`, end: `${year}-${pad(month)}-${pad(last)}` };
}

export function quarterOf(month: number) {
  return Math.ceil(month / 3);
}

/** Reads ?ym=2026-12 (defaults to current Manila month). */
export function parsePeriod(ym?: string | string[]) {
  const v = Array.isArray(ym) ? ym[0] : ym;
  const m = v?.match(/^(\d{4})-(\d{2})$/);
  if (m) {
    const month = Number(m[2]);
    if (month >= 1 && month <= 12) return { year: Number(m[1]), month };
  }
  const { year, month } = nowInManila();
  return { year, month };
}

export function periodLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-PH", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function ymString(year: number, month: number) {
  return `${year}-${pad(month)}`;
}
