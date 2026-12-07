import { and, between, desc, eq, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { monthRange } from "./period";
import { cached } from "./cache";

/** Customers a rep billed in a month: invoice count, value and weeks billed. */
export const billedCustomers = cached("billed-customers-v1", async (year: number, month: number, userId: number) => {
  const { start, end } = monthRange(year, month);
  const value = sql<string>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)`;
  return await db()
    .select({
      customerId: s.invoices.customerId,
      customerName: sql<string>`max(${s.invoices.customerName})`,
      invoices: sql<number>`count(distinct ${s.invoices.invoiceId})::int`,
      value,
      weeks: sql<string>`string_agg(distinct ${s.invoices.weekBucket}::text, ', ' order by ${s.invoices.weekBucket}::text)`,
      lastDate: sql<string>`max(${s.invoices.invoiceDate})`,
    })
    .from(s.invoices)
    .leftJoin(s.invoiceItems, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
    .where(and(eq(s.invoices.userId, userId), between(s.invoices.invoiceDate, start, end)))
    .groupBy(s.invoices.customerId)
    .orderBy(desc(value));
});
