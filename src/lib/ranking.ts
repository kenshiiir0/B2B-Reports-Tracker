import { and, gte, lte, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { cached } from "./cache";
import { KEEP_CHANNEL } from "./config";
import { monthRange, nowInManila, todayIso } from "./period";

/**
 * Where B2B stands among the company's departments (Zoho salesperson prefixes), month to date and per day.
 * Other departments' amounts are used for the ranking only and never leave this function:
 * the result carries B2B's own figures, the company total, and the order of the channels.
 */
export type CompanyRanking = {
  /** Channel names, best first, month to date. */
  order: string[];
  rank: number | null; // B2B's place month to date; null without B2B sales
  b2b: number;
  companyTotal: number;
  /** Per day with company sales, newest first. */
  days: { date: string; b2b: number; rank: number | null; of: number; mtdRank: number | null }[];
  asOf: string; // last day counted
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

  const mtd = new Map<string, number>();
  const days: CompanyRanking["days"] = [];
  for (const [date, totals] of byDay) {
    for (const [c, v] of totals) mtd.set(c, (mtd.get(c) ?? 0) + v);
    days.push({
      date,
      b2b: totals.get(KEEP_CHANNEL) ?? 0,
      rank: placeOf(totals, KEEP_CHANNEL),
      of: [...totals.values()].filter((v) => v > 0).length,
      mtdRank: placeOf(mtd, KEEP_CHANNEL),
    });
  }

  return {
    order: [...mtd.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([c]) => c),
    rank: placeOf(mtd, KEEP_CHANNEL),
    b2b: mtd.get(KEEP_CHANNEL) ?? 0,
    companyTotal: [...mtd.values()].reduce((a, b) => a + b, 0),
    days: days.reverse(),
    asOf,
  };
}

export const getCompanyRanking = cached("company-ranking-v1", computeCompanyRanking);
