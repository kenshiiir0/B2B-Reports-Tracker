import { peso } from "@/lib/format";
import { hospitalInvoicePage } from "@/lib/hospital";
import { weekBucketForDate } from "@/lib/period";
import { statusTone } from "./invoice-list";
import { Pager, PAGE_SIZE } from "./pager";
import { Badge, Card, CardHeader, ReportScroll } from "./ui";

/** One page (50) of a month's hospital invoices with their line items. `rep`: "HOS", "TeleSales" or "HOS|PASAY". */
export async function HospitalInvoiceList({ year, month, asOf, rep, page, query }: {
  year: number; month: number; asOf: string; rep?: string; page: number; query: Record<string, string | undefined>;
}) {
  const { summary, rows, items } = await hospitalInvoicePage(year, month, asOf, rep ?? null, page, PAGE_SIZE);
  const byInvoice = Map.groupBy(items, (i) => i.invoiceId);
  return (
    <Card>
      <CardHeader title="Invoices" description={`${summary.n} invoices · ${peso(summary.sales)} billed. Expand an invoice to see its line items.`} />
      <div className="divide-y divide-slate-100 text-sm">
        {rows.length === 0 && <p className="px-5 py-6 text-slate-500">No invoices for this selection.</p>}
        {rows.map((inv) => (
          <details key={inv.invoiceId} className="group">
            <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-4 py-3 hover:bg-brand-soft/60 focus-visible:outline-offset-[-3px] sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:px-6">
              <span className="row-span-2 min-w-0">
                <span className="block font-semibold break-words text-ink">{inv.customerName}</span>
                <span className="mt-0.5 block text-xs leading-5 break-words text-slate-600">{inv.invoiceNumber} · {inv.invoiceDate} · {weekBucketForDate(inv.invoiceDate)} · {inv.salesperson}</span>
              </span>
              <span className="flex flex-wrap justify-end gap-1 sm:row-span-2"><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></span>
              <span className="flex items-center justify-end gap-2 font-semibold whitespace-nowrap text-ink tabular-nums sm:row-span-2 sm:min-w-28">
                {peso(Number(inv.amount))}
                <span aria-hidden="true" className="text-brand transition group-open:rotate-180">⌄</span>
              </span>
            </summary>
            <div className="border-t border-line bg-canvas px-4 py-4 sm:px-6">
              <ReportScroll label={`Line items for ${inv.invoiceNumber}`} className="rounded-lg border border-line bg-white">
                <table className="data">
                  <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Total</th></tr></thead>
                  <tbody>
                    {(byInvoice.get(inv.invoiceId) ?? []).map((l) => (
                      <tr key={l.id}><td>{l.itemName}</td><td className="num">{Number(l.quantity)}</td><td className="num">{peso(Number(l.itemTotal))}</td></tr>
                    ))}
                  </tbody>
                </table>
              </ReportScroll>
              <p className="mt-2 text-xs break-words text-slate-600">
                Net of VAT {peso(Number(inv.amount))} · total incl. VAT {peso(Number(inv.total))} · balance {peso(Number(inv.balance))}
              </p>
            </div>
          </details>
        ))}
      </div>
      <Pager page={page} total={summary.n} path="/hospital/invoices" query={query} />
    </Card>
  );
}
