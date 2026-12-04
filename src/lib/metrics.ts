import { and, between, eq, inArray, isNotNull, notInArray, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import type { WeekBucket } from "@/db/schema";
import { NEW_BRANDS, STRETCH_FACTOR, UNSUCCESSFUL_OUTCOMES, TIMEZONE } from "./config";
import { monthRange, WEEKS } from "./period";
import { getSetting, SETTING_KEYS } from "./settings";

export type Weekly = Record<WeekBucket, number> & { total: number };

export type RepMetrics = {
  userId: number;
  values: Weekly;
  tlb: Weekly;
  billing: Weekly; // weekly = distinct customers that week; total = distinct customers in the month
  calls: Weekly;
  newBrands: Record<string, Weekly>;
  cmt: Weekly;
  target: {
    values: number;
    stretch: number;
    tlb: number;
    billing: number;
    calls: number;
    newBrands: Record<string, number>;
  };
};

const emptyWeekly = (): Weekly => ({ W1: 0, W2: 0, W3: 0, W4: 0, total: 0 });

function blank(userId: number): RepMetrics {
  return {
    userId,
    values: emptyWeekly(),
    tlb: emptyWeekly(),
    billing: emptyWeekly(),
    calls: emptyWeekly(),
    newBrands: Object.fromEntries(NEW_BRANDS.map((b) => [b, emptyWeekly()])),
    cmt: emptyWeekly(),
    target: { values: 0, stretch: 0, tlb: 0, billing: 0, calls: 0, newBrands: {} },
  };
}

/**
 * All four trackers + New Brands + commitments + targets for the given reps and month.
 * Every number on every dashboard comes from here, so a rule change is a one-file edit.
 */
export async function getMonthlyMetrics(year: number, month: number, userIds: number[]) {
  const out = new Map<number, RepMetrics>(userIds.map((id) => [id, blank(id)]));
  if (userIds.length === 0) return out;

  const d = db();
  const { start, end } = monthRange(year, month);
  const inMonth = between(s.invoices.invoiceDate, start, end);
  const forUsers = inArray(s.invoices.userId, userIds);
  const excludeUnsuccessful = await getSetting(SETTING_KEYS.excludeUnsuccessfulCalls, true);

  const callFilters: SQL[] = [
    inArray(s.callLogs.userId, userIds),
    sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date BETWEEN ${start} AND ${end}`,
  ];
  if (excludeUnsuccessful) callFilters.push(notInArray(s.callLogs.outcome, UNSUCCESSFUL_OUTCOMES));

  const [valueRows, billingWeekRows, billingMonthRows, callRows, brandRows, cmtRows, targetRows] = await Promise.all([
    // 1. Values + 2. TLB (TLB = distinct product lines per invoice, summed)
    d.select({
        userId: s.invoices.userId,
        week: s.invoices.weekBucket,
        values: sql<string>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)`,
        tlb: sql<number>`count(distinct ${s.invoiceItems.invoiceId} || '|' || coalesce(${s.invoiceItems.sku}, ${s.invoiceItems.itemName}))::int`,
      })
      .from(s.invoiceItems)
      .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
      .where(and(inMonth, forUsers))
      .groupBy(s.invoices.userId, s.invoices.weekBucket),

    // 3. Billing efficiency — unique billed customers per week
    d.select({
        userId: s.invoices.userId,
        week: s.invoices.weekBucket,
        n: sql<number>`count(distinct ${s.invoices.customerId})::int`,
      })
      .from(s.invoices)
      .where(and(inMonth, forUsers))
      .groupBy(s.invoices.userId, s.invoices.weekBucket),

    // ... and per month (a customer billed in W1 and W3 counts once)
    d.select({
        userId: s.invoices.userId,
        n: sql<number>`count(distinct ${s.invoices.customerId})::int`,
      })
      .from(s.invoices)
      .where(and(inMonth, forUsers))
      .groupBy(s.invoices.userId),

    // 4. Effective calls
    d.select({
        userId: s.callLogs.userId,
        week: s.callLogs.weekBucket,
        n: sql<number>`count(*)::int`,
      })
      .from(s.callLogs)
      .where(and(...callFilters))
      .groupBy(s.callLogs.userId, s.callLogs.weekBucket),

    // New Brands (value billed per brand)
    d.select({
        userId: s.invoices.userId,
        week: s.invoices.weekBucket,
        brand: s.invoiceItems.brand,
        value: sql<string>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)`,
      })
      .from(s.invoiceItems)
      .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
      .where(and(inMonth, forUsers, isNotNull(s.invoiceItems.brand)))
      .groupBy(s.invoices.userId, s.invoices.weekBucket, s.invoiceItems.brand),

    d.select().from(s.commitments)
      .where(and(inArray(s.commitments.userId, userIds), eq(s.commitments.year, year), eq(s.commitments.month, month))),

    d.select().from(s.targets)
      .where(and(inArray(s.targets.userId, userIds), eq(s.targets.year, year), eq(s.targets.month, month))),
  ]);

  const add = (w: Weekly, week: WeekBucket, n: number) => {
    w[week] += n;
    w.total += n;
  };

  for (const r of valueRows) {
    const m = r.userId != null ? out.get(r.userId) : undefined;
    if (!m) continue;
    add(m.values, r.week, Number(r.values));
    add(m.tlb, r.week, r.tlb);
  }
  for (const r of billingWeekRows) {
    const m = r.userId != null ? out.get(r.userId) : undefined;
    if (m) m.billing[r.week] = r.n;
  }
  for (const r of billingMonthRows) {
    const m = r.userId != null ? out.get(r.userId) : undefined;
    if (m) m.billing.total = r.n;
  }
  for (const r of callRows) {
    const m = out.get(r.userId);
    if (m) add(m.calls, r.week, r.n);
  }
  for (const r of brandRows) {
    const m = r.userId != null ? out.get(r.userId) : undefined;
    if (!m || !r.brand) continue;
    m.newBrands[r.brand] ??= emptyWeekly();
    add(m.newBrands[r.brand], r.week, Number(r.value));
  }
  for (const r of cmtRows) {
    const m = out.get(r.userId);
    if (m) add(m.cmt, r.weekBucket, Number(r.amount));
  }
  for (const t of targetRows) {
    const m = out.get(t.userId);
    if (!m) continue;
    const v = Number(t.valuesTarget);
    m.target = {
      values: v,
      stretch: Math.round(v * STRETCH_FACTOR),
      tlb: t.tlbTarget,
      billing: t.billingEffTarget,
      calls: t.callsTarget,
      newBrands: t.newBrandsTargets ?? {},
    };
  }
  return out;
}

/** Sum several reps into one Grand Total row (billing total is summed, not de-duplicated). */
export function grandTotal(list: RepMetrics[]): RepMetrics {
  const g = blank(0);
  const sumW = (a: Weekly, b: Weekly) => {
    for (const k of [...WEEKS, "total"] as const) a[k] += b[k];
  };
  for (const m of list) {
    sumW(g.values, m.values);
    sumW(g.tlb, m.tlb);
    sumW(g.billing, m.billing);
    sumW(g.calls, m.calls);
    sumW(g.cmt, m.cmt);
    for (const [b, w] of Object.entries(m.newBrands)) {
      g.newBrands[b] ??= emptyWeekly();
      sumW(g.newBrands[b], w);
    }
    g.target.values += m.target.values;
    g.target.stretch += m.target.stretch;
    g.target.tlb += m.target.tlb;
    g.target.billing += m.target.billing;
    g.target.calls += m.target.calls;
    for (const [b, v] of Object.entries(m.target.newBrands)) {
      g.target.newBrands[b] = (g.target.newBrands[b] ?? 0) + v;
    }
  }
  return g;
}

export async function activeReps() {
  return db()
    .select({ id: s.users.id, shortName: s.users.shortName, fullName: s.users.fullName })
    .from(s.users)
    .where(and(eq(s.users.role, "rep"), eq(s.users.isActive, true)))
    .orderBy(s.users.id);
}
