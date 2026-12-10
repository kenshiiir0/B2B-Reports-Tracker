import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { cached } from "./cache";
import { KEEP_CHANNEL } from "./config";
import type { WeekBucket } from "@/db/schema";
import { monthRange, nowInManila, todayIso, weekBucketForDate, WEEKS } from "./period";

/**
 * Where B2B stands among the company's departments (Zoho salesperson prefixes), month to date and per day,
 * plus the same pivot as the team's export: Sum of Item Total by CHANNEL × WEEK.
 */
export type CompanyRanking = {
  /** Channel names, best first, month to date. */
  order: string[];
  /** Pivot rows in `order`: net sales per week bucket and for the month. */
  pivot: { channel: string; weeks: Record<WeekBucket, number>; total: number }[];
  rank: number | null; // B2B's place month to date; null without B2B sales
  b2b: number;
  companyTotal: number;
  /** Per day with company sales, newest first; `channels` = each department's net sales that day. */
  days: { date: string; b2b: number; rank: number | null; of: number; channels: Record<string, number> }[];
  asOf: string; // last day counted
  /** False until every department's invoices for the month are loaded (company_months); then hide the ranking. */
  complete: boolean;
  /** Other-department invoices still to load, when incomplete. */
  pending: number;
};

/** 1-based place of `channel` when `totals` are sorted high → low; null when it sold nothing. */
function placeOf(totals: Map<string, number>, channel: string) {
  if (!(totals.get(channel) ?? 0)) return null;
  const sorted = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return sorted.findIndex(([c]) => c === channel) + 1;
}

export async function computeCompanyRanking(year: number, month: number): Promise<CompanyRanking> {
  const { start, end } = monthRange(year, month);
  const now = nowInManila();
  const asOf = year === now.year && month === now.month ? todayIso() : end;

  const [status] = await db().select().from(s.companyMonths)
    .where(eq(s.companyMonths.month, `${year}-${String(month).padStart(2, "0")}`));

  const rows = await db()
    .select({
      date: sql<string>`${s.companyInvoices.invoiceDate}::text`,
      channel: s.companyInvoices.channel,
      amount: sql<number>`sum(${s.companyInvoices.amount})::float`,
    })
    .from(s.companyInvoices)
    .where(and(gte(s.companyInvoices.invoiceDate, start), lte(s.companyInvoices.invoiceDate, asOf)))
    .groupBy(s.companyInvoices.invoiceDate, s.companyInvoices.channel)
    .orderBy(s.companyInvoices.invoiceDate);

  const byDay = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (!byDay.has(r.date)) byDay.set(r.date, new Map());
    byDay.get(r.date)!.set(r.channel, r.amount);
  }

  const pivotMap = new Map<string, Record<WeekBucket, number>>();
  for (const r of rows) {
    if (!pivotMap.has(r.channel)) pivotMap.set(r.channel, Object.fromEntries(WEEKS.map((w) => [w, 0])) as Record<WeekBucket, number>);
    pivotMap.get(r.channel)![weekBucketForDate(r.date)] += r.amount;
  }

  const mtd = new Map<string, number>();
  const days: CompanyRanking["days"] = [];
  for (const [date, totals] of byDay) {
    for (const [c, v] of totals) mtd.set(c, (mtd.get(c) ?? 0) + v);
    days.push({
      date,
      b2b: totals.get(KEEP_CHANNEL) ?? 0,
      rank: placeOf(totals, KEEP_CHANNEL),
      of: [...totals.values()].filter((v) => v > 0).length,
      channels: Object.fromEntries(totals),
    });
  }

  const order = [...mtd.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return {
    order,
    pivot: order.map((channel) => ({ channel, weeks: pivotMap.get(channel)!, total: mtd.get(channel) ?? 0 })),
    rank: placeOf(mtd, KEEP_CHANNEL),
    b2b: mtd.get(KEEP_CHANNEL) ?? 0,
    companyTotal: [...mtd.values()].reduce((a, b) => a + b, 0),
    days: days.reverse(),
    asOf,
    complete: status?.complete ?? false,
    pending: status?.pending ?? 0,
  };
}

export const getCompanyRanking = cached("company-ranking-v5", computeCompanyRanking);
