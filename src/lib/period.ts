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

/** Mon–Sat working days left in the month, counting today. 0 for past months. */
export function workingDaysLeft(year: number, month: number) {
  const now = nowInManila();
  const last = Number(monthRange(year, month).end.slice(8));
  let from: number;
  if (year < now.year || (year === now.year && month < now.month)) return 0;
  else if (year === now.year && month === now.month) from = now.day;
  else from = 1;
  let n = 0;
  for (let d = from; d <= last; d++) if (new Date(Date.UTC(year, month - 1, d)).getUTCDay() !== 0) n++;
  return n;
}

/**
 * How far through the month's Mon–Sat working days we are (0–1), today counted as done.
 * Past months 1, future months 0. Used for the "on pace" check: by now a rep should have about
 * this share of the monthly target.
 */
export function monthPace(year: number, month: number) {
  const now = nowInManila();
  if (year * 12 + month < now.year * 12 + now.month) return 1;
  if (year * 12 + month > now.year * 12 + now.month) return 0;
  const last = Number(monthRange(year, month).end.slice(8));
  let total = 0;
  let done = 0;
  for (let d = 1; d <= last; d++) {
    if (new Date(Date.UTC(year, month - 1, d)).getUTCDay() === 0) continue;
    total++;
    if (d <= now.day) done++;
  }
  return total ? done / total : 0;
}

/**
 * What "Sync Zoho" and the scheduled syncs cover: last month + this month (Manila). Last month is
 * included so late edits and voids still land; older months are closed and only re-synced from the CLI.
 */
export function syncWindow() {
  const { year, month } = nowInManila();
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  return { start: monthRange(prev.year, prev.month).start, end: monthRange(year, month).end };
}

/**
 * The call list's date filter (?from=YYYY-MM-DD&to=YYYY-MM-DD), kept inside the selected month.
 * Missing or out-of-month values fall back to the month's first / last day; `filtered` is false then.
 */
export function parseDayRange(sp: { from?: string; to?: string }, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= start && v <= end ? v : undefined);
  let from = ok(sp.from) ?? start;
  let to = ok(sp.to) ?? end;
  if (from > to) [from, to] = [to, from];
  return { from, to, filtered: from !== start || to !== end, start, end };
}
