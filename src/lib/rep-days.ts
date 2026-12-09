import { and, between, eq, inArray, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { cached } from "./cache";
import { monthRange } from "./period";

/** One rep's day: net sales (line Item Total, like Revenue), invoices, customers, and place among the reps that sold that day. */
export type RepDay = { date: string; sales: number; invoices: number; customers: number; rank: number | null; of: number };

/** Sales per rep per day for a month, all active reps in one query (cached; plain rows so they survive the JSON cache). */
const loadDailyRows = cached("rep-days-v1", async (year: number, month: number) => {
  const d = db();
  const { start, end } = monthRange(year, month);
  const reps = d.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.role, "rep"), eq(s.users.isActive, true)));
  return await d
    .select({
      userId: s.invoices.userId,
      date: sql<string>`${s.invoices.invoiceDate}::text`,
      sales: sql<number>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)::float`,
      invoices: sql<number>`count(distinct ${s.invoices.invoiceId})::int`,
      customers: sql<number>`count(distinct ${s.invoices.customerId})::int`,
    })
    .from(s.invoiceItems)
    .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
    .where(and(between(s.invoices.invoiceDate, start, end), inArray(s.invoices.userId, reps)))
    .groupBy(s.invoices.userId, s.invoices.invoiceDate);
});

/** The days `userId` billed this month, oldest first, each with their rank among the reps who billed that day. */
export async function getRepDays(year: number, month: number, userId: number): Promise<RepDay[]> {
  const rows = await loadDailyRows(year, month);
  const byDate = new Map<string, { userId: number; sales: number }[]>();
  for (const r of rows) {
    if (r.userId == null || !(r.sales > 0)) continue;
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date)!.push({ userId: r.userId, sales: r.sales });
  }
  return rows
    .filter((r) => r.userId === userId)
    .map((r) => {
      const day = (byDate.get(r.date) ?? []).sort((a, b) => b.sales - a.sales);
      const at = day.findIndex((x) => x.userId === userId);
      return { date: r.date, sales: r.sales, invoices: r.invoices, customers: r.customers, rank: at >= 0 ? at + 1 : null, of: day.length };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
