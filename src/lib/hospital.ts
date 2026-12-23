import { and, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import type { WeekBucket } from "@/db/schema";
import { cached } from "./cache";
import { HOSPITAL_CHANNEL } from "./config";
import { monthRange, nowInManila, pad, todayIso, weekBucketForDate } from "./period";

/** The two groups in the Hospital Division: area accounts ("HOS | LAGUNA") and people ("TeleSales | Name"). */
export type HospitalGroup = "HOS" | "TeleSales";

export type HospitalWeekly = Record<WeekBucket, number> & { total: number };

export type HospitalRow = {
  name: string;
  group: HospitalGroup;
  weeks: Record<WeekBucket, number>;
  total: number;
  invoices: number;
  customers: number;
  products: number;
  /** Per week and for the month: sales; distinct products (TLB rule); distinct customers (Billing Efficiency rule). */
  revenue: HospitalWeekly;
  tlb: HospitalWeekly;
  billing: HospitalWeekly;
};

export type HospitalStats = {
  asOf: string; // last day counted, the same cut-off as the company ranking
  /** The running month, compared with the same days last month. */
  partial: boolean;
  sales: number;
  invoices: number;
  customers: number; // distinct customers billed
  products: number; // distinct item names, the TLB rule
  /** Still unpaid on these invoices, with VAT. */
  unpaid: number;
  /** The whole Hospital Division: a customer or product both divisions sold counts once. */
  all: HospitalRow;
  groups: HospitalRow[];
  people: HospitalRow[];
  days: { date: string; HOS: number; TeleSales: number; total: number; invoices: number }[];
  topCustomers: { name: string; sales: number; invoices: number }[];
  topProducts: { name: string; sales: number; quantity: number }[];
  /** Last month up to the same day (the whole month for a past month); null if it isn't fully loaded. */
  previous: number | null;
  complete: boolean;
  loaded: number;
  expected: number;
};

const TOP = 10;

/** "HOS | LAGUNA" → HOS, LAGUNA */
function split(salesperson: string): { group: HospitalGroup; name: string } {
  const [prefix, ...rest] = salesperson.split("|");
  return {
    group: prefix.trim().toUpperCase() === "TELESALES" ? "TeleSales" : "HOS",
    name: rest.join("|").trim() || salesperson,
  };
}

/** Hospital invoices here vs. in the company ranking for [start, end]: equal = everything is loaded. */
async function coverage(year: number, month: number, start: string, end: string) {
  const d = db();
  const [[have], [want], [status]] = await d.batch([
    d.select({ n: sql<number>`count(*)::int`, sales: sql<number>`coalesce(sum(${s.hospitalInvoices.amount}), 0)::float` })
      .from(s.hospitalInvoices)
      .where(and(gte(s.hospitalInvoices.invoiceDate, start), lte(s.hospitalInvoices.invoiceDate, end))),
    d.select({ n: sql<number>`count(*)::int` }).from(s.companyInvoices)
      .where(and(eq(s.companyInvoices.channel, HOSPITAL_CHANNEL), gte(s.companyInvoices.invoiceDate, start), lte(s.companyInvoices.invoiceDate, end))),
    d.select({ complete: s.companyMonths.complete }).from(s.companyMonths).where(eq(s.companyMonths.month, `${year}-${pad(month)}`)),
  ]);
  return { loaded: have.n, expected: want.n, sales: have.sales, complete: !!status?.complete && have.n >= want.n };
}

type Sets = Record<WeekBucket, Set<string>>;
const sets = (): Sets => ({ W1: new Set(), W2: new Set(), W3: new Set(), W4: new Set() });
const count = (x: Sets, total: Set<string>): HospitalWeekly => ({ W1: x.W1.size, W2: x.W2.size, W3: x.W3.size, W4: x.W4.size, total: total.size });

type Acc = Omit<HospitalRow, "revenue" | "tlb" | "billing"> & { customerIds: Set<string>; items: Set<string>; weekCustomers: Sets; weekItems: Sets };
const row = (name: string, group: HospitalGroup): Acc => ({
  name, group, weeks: { W1: 0, W2: 0, W3: 0, W4: 0 }, total: 0, invoices: 0, customers: 0, products: 0,
  customerIds: new Set(), items: new Set(), weekCustomers: sets(), weekItems: sets(),
});
const finish = ({ customerIds, items, weekCustomers, weekItems, ...r }: Acc): HospitalRow => ({
  ...r, customers: customerIds.size, products: items.size,
  revenue: { ...r.weeks, total: r.total }, tlb: count(weekItems, items), billing: count(weekCustomers, customerIds),
});

export async function computeHospitalStats(year: number, month: number): Promise<HospitalStats> {
  const { start, end } = monthRange(year, month);
  const now = nowInManila();
  const current = year === now.year && month === now.month;
  const asOf = current ? todayIso() : end;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prev = monthRange(prevYear, prevMonth);
  const sameDay = `${prev.start.slice(0, 8)}${asOf.slice(8)}`;
  const prevEnd = current && sameDay < prev.end ? sameDay : prev.end;

  const d = db();
  const inMonth = and(gte(s.hospitalInvoices.invoiceDate, start), lte(s.hospitalInvoices.invoiceDate, asOf));
  const [[invoices, items], cover, before] = await Promise.all([
    d.batch([
      d.select({
        id: s.hospitalInvoices.invoiceId, date: sql<string>`${s.hospitalInvoices.invoiceDate}::text`,
        customerName: s.hospitalInvoices.customerName, salesperson: s.hospitalInvoices.salesperson,
        amount: sql<number>`${s.hospitalInvoices.amount}::float`, balance: sql<number>`${s.hospitalInvoices.balance}::float`,
      }).from(s.hospitalInvoices).where(inMonth),
      d.select({
        invoiceId: s.hospitalInvoiceItems.invoiceId, name: s.hospitalInvoiceItems.itemName,
        quantity: sql<number>`${s.hospitalInvoiceItems.quantity}::float`, total: sql<number>`${s.hospitalInvoiceItems.itemTotal}::float`,
      }).from(s.hospitalInvoiceItems)
        .innerJoin(s.hospitalInvoices, eq(s.hospitalInvoices.invoiceId, s.hospitalInvoiceItems.invoiceId)).where(inMonth),
    ]),
    coverage(year, month, start, asOf),
    coverage(prevYear, prevMonth, prev.start, prevEnd),
  ]);

  const all = row("Hospital Division", "HOS");
  const groups = new Map<string, Acc>([["HOS", row("HOS", "HOS")], ["TeleSales", row("TeleSales", "TeleSales")]]);
  const people = new Map<string, Acc>();
  const days = new Map<string, HospitalStats["days"][number]>();
  const customers = new Map<string, HospitalStats["topCustomers"][number]>();
  const products = new Map<string, HospitalStats["topProducts"][number]>();
  const rowsOf = new Map<string, { accs: Acc[]; week: WeekBucket }>(); // invoice → the rows it counts in

  for (const inv of invoices) {
    const { group, name } = split(inv.salesperson);
    const key = `${group}|${name.toUpperCase()}`;
    if (!people.has(key)) people.set(key, row(name, group));
    const accs = [all, groups.get(group)!, people.get(key)!];
    const week = weekBucketForDate(inv.date);
    rowsOf.set(inv.id, { accs, week });
    const customer = inv.customerName.trim(); // by name, the Billing Efficiency rule
    for (const a of accs) {
      a.weeks[week] += inv.amount;
      a.total += inv.amount;
      a.invoices++;
      a.customerIds.add(customer);
      a.weekCustomers[week].add(customer);
    }
    const day = days.get(inv.date) ?? { date: inv.date, HOS: 0, TeleSales: 0, total: 0, invoices: 0 };
    day[group] += inv.amount; day.total += inv.amount; day.invoices++;
    days.set(inv.date, day);
    const c = customers.get(customer) ?? { name: customer, sales: 0, invoices: 0 };
    c.sales += inv.amount; c.invoices++;
    customers.set(customer, c);
  }
  for (const it of items) {
    const name = it.name.trim();
    const of = rowsOf.get(it.invoiceId);
    of?.accs.forEach((a) => { a.items.add(name); a.weekItems[of.week].add(name); });
    const p = products.get(name) ?? { name, sales: 0, quantity: 0 };
    p.sales += it.total; p.quantity += it.quantity;
    products.set(name, p);
  }

  const best = <T extends { sales: number }>(m: Map<string, T>) => [...m.values()].sort((a, b) => b.sales - a.sales).slice(0, TOP);
  return {
    asOf,
    partial: current,
    sales: invoices.reduce((n, i) => n + i.amount, 0),
    invoices: invoices.length,
    customers: customers.size,
    products: products.size,
    unpaid: invoices.reduce((n, i) => n + i.balance, 0),
    all: finish(all),
    groups: [...groups.values()].map(finish),
    people: [...people.values()].map(finish).sort((a, b) => b.total - a.total),
    days: [...days.values()].sort((a, b) => b.date.localeCompare(a.date)),
    topCustomers: best(customers),
    topProducts: best(products),
    previous: before.complete ? before.sales : null,
    complete: cover.complete,
    loaded: cover.loaded,
    expected: cover.expected,
  };
}

export const getHospitalStats = cached("hospital-stats-v2", computeHospitalStats);

/** One page of the month's invoices, newest first, with line items. `rep`: "HOS", "TeleSales", "HOS|PASAY" or null for all (same rules as split()). */
export const hospitalInvoicePage = cached("hospital-invoice-page-v1", async (
  year: number, month: number, asOf: string, rep: string | null, page: number, size: number,
) => {
  const d = db(), t = s.hospitalInvoices;
  const parts: SQL[] = [gte(t.invoiceDate, monthRange(year, month).start), lte(t.invoiceDate, asOf)];
  if (rep) {
    const [group, ...rest] = rep.split("|");
    const tele = sql`upper(trim(split_part(${t.salesperson}, '|', 1))) = 'TELESALES'`;
    parts.push(group === "TeleSales" ? tele : sql`not (${tele})`);
    if (rest.length) parts.push(sql`upper(trim(substr(${t.salesperson}, strpos(${t.salesperson}, '|') + 1))) = ${rest.join("|").trim().toUpperCase()}`);
  }
  const where = and(...parts);
  const order = [desc(t.invoiceDate), desc(t.invoiceNumber)];
  const offset = (page - 1) * size;
  const ids = d.select({ id: t.invoiceId }).from(t).where(where).orderBy(...order).limit(size).offset(offset);
  const [[summary], rows, items] = await d.batch([
    d.select({ n: sql<number>`count(*)::int`, sales: sql<number>`coalesce(sum(${t.amount}), 0)::float` }).from(t).where(where),
    d.select().from(t).where(where).orderBy(...order).limit(size).offset(offset),
    d.select().from(s.hospitalInvoiceItems).where(inArray(s.hospitalInvoiceItems.invoiceId, ids)),
  ]);
  return { summary, rows, items };
});
