import { and, between, eq, inArray, isNotNull, sql, type Column, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import type { WeekBucket } from "@/db/schema";
import { NEW_BRANDS, STRETCH_FACTOR, UNSUCCESSFUL_OUTCOMES, TIMEZONE } from "./config";
import { monthRange, WEEKS } from "./period";
import { cached } from "./cache";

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

export type Rep = { id: number; shortName: string; fullName: string; role: string };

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
 * All four trackers + New Brands + commitments + targets, for months fromMonth..toMonth of one year.
 * Every query goes to Neon in ONE request (db.batch), because each round trip costs ~300 ms from the office.
 *
 * userIds: those users only (any role). Omitted: all active reps.
 * Returns the reps and, per month, a map userId -> metrics.
 */
/** The raw query results (cached; see lib/cache.ts). getMetrics shapes them. */
const loadMetricRows = cached("metrics-v3", async (year: number, fromMonth: number, toMonth: number, userIds?: number[]) => {
  const d = db();
  const start = monthRange(year, fromMonth).start;
  const end = monthRange(year, toMonth).end;

  const whoCond = userIds
    ? inArray(s.users.id, userIds.length ? userIds : [-1])
    : and(eq(s.users.role, "rep"), eq(s.users.isActive, true))!;
  const who = d.select({ id: s.users.id }).from(s.users).where(whoCond);

  const inRange = between(s.invoices.invoiceDate, start, end);
  const forUsers = inArray(s.invoices.userId, who);
  const invMonth = sql<number>`extract(month from ${s.invoices.invoiceDate})::int`;
  const callDate = sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date`;
  const callMonth = sql<number>`extract(month from ${callDate})::int`;
  const unsuccessful = sql<boolean>`${s.callLogs.outcome} in (${sql.join(UNSUCCESSFUL_OUTCOMES.map((o) => sql`${o}`), sql`, `)})`;
  // Same counting as the TST sheet: an item / customer counts once per week, and once per month
  const itemKey = sql`lower(trim(${s.invoiceItems.itemName}))`;
  const callKey = sql`coalesce(${s.callLogs.customerId}, lower(trim(${s.callLogs.hospitalName})))`;
  const callsIn = and(inArray(s.callLogs.userId, who), sql`${callDate} BETWEEN ${start} AND ${end}`);
  const effective = sql<number>`(count(distinct ${callKey}) filter (where not ${unsuccessful}))::int`;
  const attempts = sql<number>`count(distinct ${callKey})::int`;
  const periodCond = (y: Column, m: Column): SQL =>
    and(eq(y, year), between(m, fromMonth, toMonth))!;

  const [reps, valueRows, tlbMonthRows, billingWeekRows, billingMonthRows, callRows, callMonthRows, brandRows, cmtRows, targetRows] = await d.batch([
    d.select({ id: s.users.id, shortName: s.users.shortName, fullName: s.users.fullName, role: s.users.role })
      .from(s.users).where(whoCond).orderBy(s.users.id),

    // 1. Values + 2. TLB per week (TLB = distinct item names billed that week)
    d.select({
        userId: s.invoices.userId, month: invMonth, week: s.invoices.weekBucket,
        values: sql<string>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)`,
        tlb: sql<number>`count(distinct ${itemKey})::int`,
      })
      .from(s.invoiceItems)
      .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
      .where(and(inRange, forUsers))
      .groupBy(s.invoices.userId, invMonth, s.invoices.weekBucket),

    // ... TLB per month (an item billed in W1 and W3 counts once)
    d.select({ userId: s.invoices.userId, month: invMonth, n: sql<number>`count(distinct ${itemKey})::int` })
      .from(s.invoiceItems)
      .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
      .where(and(inRange, forUsers))
      .groupBy(s.invoices.userId, invMonth),

    // 3. Billing efficiency — unique billed customers per week ...
    d.select({ userId: s.invoices.userId, month: invMonth, week: s.invoices.weekBucket, n: sql<number>`count(distinct ${s.invoices.customerId})::int` })
      .from(s.invoices).where(and(inRange, forUsers))
      .groupBy(s.invoices.userId, invMonth, s.invoices.weekBucket),

    // ... and per month (a customer billed in W1 and W3 counts once)
    d.select({ userId: s.invoices.userId, month: invMonth, n: sql<number>`count(distinct ${s.invoices.customerId})::int` })
      .from(s.invoices).where(and(inRange, forUsers))
      .groupBy(s.invoices.userId, invMonth),

    // 4. Calls = distinct customers called per week, both with and without unsuccessful outcomes
    //    so the Effective Calls filter is applied below without another query
    d.select({ userId: s.callLogs.userId, month: callMonth, week: s.callLogs.weekBucket, effective, attempts })
      .from(s.callLogs).where(callsIn)
      // group by column position: the time-zone expression carries query parameters,
      // and Postgres doesn't treat two parameterised copies of an expression as the same
      .groupBy(sql`1`, sql`2`, sql`3`),

    // ... and per month (a customer called in W1 and W3 counts once)
    d.select({ userId: s.callLogs.userId, month: callMonth, effective, attempts })
      .from(s.callLogs).where(callsIn)
      .groupBy(sql`1`, sql`2`),

    // New Brands (value billed per brand)
    d.select({
        userId: s.invoices.userId, month: invMonth, week: s.invoices.weekBucket, brand: s.invoiceItems.brand,
        value: sql<string>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)`,
      })
      .from(s.invoiceItems)
      .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
      .where(and(inRange, forUsers, isNotNull(s.invoiceItems.brand)))
      .groupBy(s.invoices.userId, invMonth, s.invoices.weekBucket, s.invoiceItems.brand),

    d.select().from(s.commitments)
      .where(and(inArray(s.commitments.userId, who), periodCond(s.commitments.year, s.commitments.month))),

    d.select().from(s.targets)
      .where(and(inArray(s.targets.userId, who), periodCond(s.targets.year, s.targets.month))),
  ]);
  return { reps, valueRows, tlbMonthRows, billingWeekRows, billingMonthRows, callRows, callMonthRows, brandRows, cmtRows, targetRows };
});

/** allCalls: count every dial attempt. Default: Effective Calls only (unsuccessful outcomes left out). */
export type MetricOptions = { allCalls?: boolean };

export async function getMetrics(year: number, fromMonth: number, toMonth: number, userIds?: number[], opts: MetricOptions = {}) {
  const { reps, valueRows, tlbMonthRows, billingWeekRows, billingMonthRows, callRows, callMonthRows, brandRows, cmtRows, targetRows } =
    await loadMetricRows(year, fromMonth, toMonth, userIds);

  const excludeUnsuccessful = !opts.allCalls;

  const byMonth = new Map<number, Map<number, RepMetrics>>();
  for (let m = fromMonth; m <= toMonth; m++) byMonth.set(m, new Map(reps.map((r) => [r.id, blank(r.id)])));
  const get = (month: number, userId: number | null) => (userId == null ? undefined : byMonth.get(month)?.get(userId));
  const add = (w: Weekly, week: WeekBucket, n: number) => {
    w[week] += n;
    w.total += n;
  };

  for (const r of valueRows) {
    const m = get(r.month, r.userId);
    if (!m) continue;
    add(m.values, r.week, Number(r.values));
    m.tlb[r.week] = r.tlb;
  }
  for (const r of tlbMonthRows) {
    const m = get(r.month, r.userId);
    if (m) m.tlb.total = r.n;
  }
  for (const r of billingWeekRows) {
    const m = get(r.month, r.userId);
    if (m) m.billing[r.week] = r.n;
  }
  for (const r of billingMonthRows) {
    const m = get(r.month, r.userId);
    if (m) m.billing.total = r.n;
  }
  const calls = (r: { effective: number; attempts: number }) => (excludeUnsuccessful ? r.effective : r.attempts);
  for (const r of callRows) {
    const m = get(r.month, r.userId);
    if (m) m.calls[r.week] = calls(r);
  }
  for (const r of callMonthRows) {
    const m = get(r.month, r.userId);
    if (m) m.calls.total = calls(r);
  }
  for (const r of brandRows) {
    const m = get(r.month, r.userId);
    if (!m || !r.brand) continue;
    m.newBrands[r.brand] ??= emptyWeekly();
    add(m.newBrands[r.brand], r.week, Number(r.value));
  }
  for (const r of cmtRows) {
    const m = get(r.month, r.userId);
    if (m) add(m.cmt, r.weekBucket, Number(r.amount));
  }
  for (const t of targetRows) {
    const m = get(t.month, t.userId);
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
  return { reps: reps as Rep[], byMonth };
}

/** One month. Omit userIds for all active reps. */
export async function getMonthlyMetrics(year: number, month: number, userIds?: number[], opts?: MetricOptions) {
  const { reps, byMonth } = await getMetrics(year, month, month, userIds, opts);
  return { reps, metrics: byMonth.get(month)! };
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

export const activeReps = cached("active-reps-v1", async () => {
  return await db()
    .select({ id: s.users.id, shortName: s.users.shortName, fullName: s.users.fullName })
    .from(s.users)
    .where(and(eq(s.users.role, "rep"), eq(s.users.isActive, true)))
    .orderBy(s.users.id);
});

/** Card description for the Effective Calls table, matching the filter. */
export const callsDescription = (allCalls: boolean) =>
  allCalls
    ? `All dial attempts, including ${UNSUCCESSFUL_OUTCOMES.join(", ")}.`
    : `Effective calls only: ${UNSUCCESSFUL_OUTCOMES.join(", ")} not counted.`;
