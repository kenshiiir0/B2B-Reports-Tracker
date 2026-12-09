import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { cached } from "./cache";
import { nowInManila } from "./period";

/**
 * B2B revenue per month, this year vs last year: the whole team (every B2B invoice, also former reps'),
 * net of VAT like the Revenue tracker (sum of line Item Total). The running month compares the same days
 * in both years (Dec 1–9 vs Dec 1–9), so it isn't a part month against a whole one.
 */
export type YoyMonth = {
  month: number; // 1–12
  prev: number;
  /** null: month hasn't started yet. */
  cur: number | null;
  /** Running month: both years counted up to this day of the month. */
  upToDay?: number;
};
export type Yoy = {
  year: number;
  months: YoyMonth[];
  /** Year to date, same months (and days) in both years. */
  ytd: { cur: number; prev: number; throughMonth: number; upToDay?: number };
  /** Last year has invoices at all (history before Jan 2025 isn't loaded). */
  hasPrev: boolean;
};

export async function computeYoy(year: number): Promise<Yoy> {
  const now = nowInManila();
  const running = year === now.year ? now.month : year < now.year ? 13 : 0; // months before this one are complete
  const day = now.day;

  const month = sql<number>`extract(month from ${s.invoices.invoiceDate})::int`;
  const yr = sql<number>`extract(year from ${s.invoices.invoiceDate})::int`;
  const rows = await db()
    .select({ year: yr, month, total: sql<number>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)::float` })
    .from(s.invoiceItems)
    .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
    .where(and(
      gte(s.invoices.invoiceDate, `${year - 1}-01-01`),
      lte(s.invoices.invoiceDate, `${year}-12-31`),
      // running month: only days up to today, in both years
      running <= 12 ? sql`not (extract(month from ${s.invoices.invoiceDate}) = ${running} and extract(day from ${s.invoices.invoiceDate}) > ${day})` : sql`true`,
    ))
    .groupBy(yr, month);

  const get = (y: number, m: number) => rows.find((r) => r.year === y && r.month === m)?.total ?? 0;
  const months: YoyMonth[] = Array.from({ length: 12 }, (_, k) => {
    const m = k + 1;
    return {
      month: m,
      prev: get(year - 1, m),
      cur: m > running ? null : get(year, m),
      ...(m === running ? { upToDay: day } : {}),
    };
  });
  const through = Math.min(running, 12);
  const upTo = months.slice(0, through);
  return {
    year,
    months,
    ytd: {
      cur: upTo.reduce((a, x) => a + (x.cur ?? 0), 0),
      prev: upTo.reduce((a, x) => a + x.prev, 0),
      throughMonth: through,
      ...(running <= 12 ? { upToDay: day } : {}),
    },
    hasPrev: rows.some((r) => r.year === year - 1 && r.total > 0),
  };
}

export const getYoy = cached("yoy-v1", computeYoy);
