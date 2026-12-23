import { and, between, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { peso } from "@/lib/format";
import { monthRange } from "@/lib/period";
import { cached } from "@/lib/cache";
import { Pager, PAGE_SIZE } from "./pager";
import { Badge, Card, CardHeader, ReportScroll } from "./ui";

export const statusTone = (st: string) =>
  st === "paid" ? "green" : st === "overdue" ? "red" : st === "partially_paid" ? "amber" : "slate";

/** One page of invoices + its line items (cached; see lib/cache.ts). */
const loadInvoicePage = cached("invoice-page-v1", async (year: number, month: number, userId: number | "unmapped" | null, page: number) => {
  const { start, end } = monthRange(year, month);
  const parts: SQL[] = [between(s.invoices.invoiceDate, start, end)];
  if (typeof userId === "number") parts.push(eq(s.invoices.userId, userId));
  if (userId === "unmapped") parts.push(isNull(s.invoices.userId));
  const where = and(...parts);
  const order = [desc(s.invoices.invoiceDate), desc(s.invoices.invoiceNumber)];
  const offset = (page - 1) * PAGE_SIZE;

  const d = db();
  const pageIds = d.select({ id: s.invoices.invoiceId }).from(s.invoices).where(where).orderBy(...order).limit(PAGE_SIZE).offset(offset);
  const [[summary], rows, items] = await d.batch([
    d.select({
        n: sql<number>`count(*)::int`,
        value: sql<string>`coalesce((select sum(${s.invoiceItems.itemTotal}) from ${s.invoiceItems} where ${inArray(s.invoiceItems.invoiceId, d.select({ id: s.invoices.invoiceId }).from(s.invoices).where(where))}), 0)`,
      }).from(s.invoices).where(where),
    d.select({ inv: s.invoices, rep: s.users.shortName })
      .from(s.invoices).leftJoin(s.users, eq(s.invoices.userId, s.users.id))
      .where(where).orderBy(...order).limit(PAGE_SIZE).offset(offset),
    d.select().from(s.invoiceItems).where(inArray(s.invoiceItems.invoiceId, pageIds)),
  ]);
  return { summary, rows, items };
});

/**
 * One page (50) of a month's invoices with their line items — fetched in a single request.
 * userId: number = one rep, "unmapped" = invoices with no rep, undefined = everyone.
 */
export async function InvoiceList({ year, month, userId, title = "Invoices", page, path, query }: {
  year: number; month: number; userId?: number | "unmapped"; title?: string;
  page: number; path: string; query: Record<string, string | undefined>;
}) {
  const { summary, rows, items } = await loadInvoicePage(year, month, userId ?? null, page);
  const byInvoice = Map.groupBy(items, (i) => i.invoiceId);

  return (
    <Card>
      <CardHeader
        title={title}
        description={`${summary.n} invoices · ${peso(Number(summary.value))} billed. Expand an invoice to see its line items.`}
      />
      <div className="divide-y divide-slate-100 text-sm">
        {rows.length === 0 && <p className="px-5 py-6 text-slate-500">No invoices for this period.</p>}
        {rows.map(({ inv, rep }) => {
          const lines = byInvoice.get(inv.invoiceId) ?? [];
          const lineTotal = lines.reduce((a, l) => a + Number(l.itemTotal), 0);
          return (
            <details key={inv.invoiceId} className="group">
              <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-4 py-3 hover:bg-brand-soft/60 focus-visible:outline-offset-[-3px] sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:px-6">
                <span className="row-span-2 min-w-0">
                  <span className="block font-semibold break-words text-ink">{inv.customerName}</span>
                  <span className="mt-0.5 block text-xs leading-5 break-words text-slate-600">{inv.invoiceNumber} · {inv.invoiceDate} · {inv.weekBucket}{rep ? ` · ${rep}` : ""}</span>
                </span>
                <span className="flex flex-wrap justify-end gap-1 sm:row-span-2">
                  {!rep && <Badge tone="amber">unmapped</Badge>}
                  <Badge tone={statusTone(inv.status)}>{inv.status}</Badge>
                </span>
                <span className="flex items-center justify-end gap-2 font-semibold whitespace-nowrap text-ink tabular-nums sm:row-span-2 sm:min-w-28">
                  {peso(lineTotal)}
                  <span aria-hidden="true" className="text-brand transition group-open:rotate-180">⌄</span>
                </span>
              </summary>
              <div className="border-t border-line bg-canvas px-4 py-4 sm:px-6">
                <ReportScroll label={`Line items for ${inv.invoiceNumber}`} className="rounded-lg border border-line bg-white">
                <table className="data">
                  <thead><tr><th>Item</th><th>Brand</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Total</th></tr></thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id}>
                        <td>{l.itemName}</td><td>{l.brand ?? ""}</td>
                        <td className="num">{Number(l.quantity)}</td><td className="num">{peso(Number(l.itemPrice))}</td>
                        <td className="num">{peso(Number(l.itemTotal))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </ReportScroll>
                <p className="mt-2 text-xs break-words text-slate-600">
                  Zoho subtotal {peso(Number(inv.subtotal))} · total incl. VAT {peso(Number(inv.total))} · balance {peso(Number(inv.balance))}
                  {inv.salespersonRaw && <> · Zoho sales person “{inv.salespersonRaw}”</>}
                </p>
              </div>
            </details>
          );
        })}
      </div>
      <Pager page={page} total={summary.n} path={path} query={query} />
    </Card>
  );
}
