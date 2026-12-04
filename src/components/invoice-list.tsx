import { and, between, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { peso } from "@/lib/format";
import { monthRange } from "@/lib/period";
import { Badge, Card, CardHeader } from "./ui";

const statusTone = (st: string) =>
  st === "paid" ? "green" : st === "overdue" ? "red" : st === "partially_paid" ? "amber" : "slate";

/** userId: number = one rep, "unmapped" = invoices with no rep, undefined = everyone. */
export async function InvoiceList({ year, month, userId, title = "Invoices" }: {
  year: number; month: number; userId?: number | "unmapped"; title?: string;
}) {
  const { start, end } = monthRange(year, month);
  const where: SQL[] = [between(s.invoices.invoiceDate, start, end)];
  if (typeof userId === "number") where.push(eq(s.invoices.userId, userId));
  if (userId === "unmapped") where.push(isNull(s.invoices.userId));

  const d = db();
  const rows = await d
    .select({ inv: s.invoices, rep: s.users.shortName })
    .from(s.invoices)
    .leftJoin(s.users, eq(s.invoices.userId, s.users.id))
    .where(and(...where))
    .orderBy(desc(s.invoices.invoiceDate))
    .limit(500);

  const items = rows.length
    ? await d.select().from(s.invoiceItems).where(inArray(s.invoiceItems.invoiceId, rows.map((r) => r.inv.invoiceId)))
    : [];
  const byInvoice = Map.groupBy(items, (i) => i.invoiceId);

  return (
    <Card>
      <CardHeader title={title} description={`${rows.length} invoice(s). Click a row to see its line items.`} />
      <div className="divide-y divide-slate-100 text-sm">
        {rows.length === 0 && <p className="px-5 py-6 text-slate-500">No invoices for this period.</p>}
        {rows.map(({ inv, rep }) => {
          const lines = byInvoice.get(inv.invoiceId) ?? [];
          const lineTotal = lines.reduce((a, l) => a + Number(l.itemTotal), 0);
          return (
            <details key={inv.invoiceId} className="group">
              <summary className="grid cursor-pointer grid-cols-[100px_130px_1fr_90px_110px_120px] items-center gap-3 px-5 py-2.5 hover:bg-slate-50">
                <span className="tabular-nums text-slate-500">{inv.invoiceDate} <span className="text-xs">{inv.weekBucket}</span></span>
                <span className="font-medium">{inv.invoiceNumber}</span>
                <span className="truncate">{inv.customerName}</span>
                <span className="text-slate-500">{rep ?? <Badge tone="amber">unmapped</Badge>}</span>
                <span><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></span>
                <span className="text-right tabular-nums">{peso(lineTotal)}</span>
              </summary>
              <div className="bg-slate-50 px-5 pb-3">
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
                <p className="mt-2 text-xs text-slate-500">
                  Zoho subtotal {peso(Number(inv.subtotal))} · total incl. VAT {peso(Number(inv.total))} · balance {peso(Number(inv.balance))}
                  {inv.salespersonRaw && <> · Zoho sales person “{inv.salespersonRaw}”</>}
                </p>
              </div>
            </details>
          );
        })}
      </div>
    </Card>
  );
}
