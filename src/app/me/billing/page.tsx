import { loadRep, RepTitle, RepTrackerSummary } from "@/components/rep-dashboard";
import { ActivityTable } from "@/components/tracker";
import { Card, CardHeader } from "@/components/ui";
import { billedCustomers } from "@/lib/billing";
import { peso } from "@/lib/format";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function MyBilling({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requirePage("me.billing");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const [{ m }, customers] = await Promise.all([loadRep(user.id, year, month), billedCustomers(year, month, user.id)]);
  return (
    <div className="space-y-6">
      <RepTitle title="Billing Efficiency" year={year} month={month} />
      <RepTrackerSummary label="Billing Efficiency" icon="billing" actual={m.billing.total} target={m.target.billing} year={year} month={month} />
      <ActivityTable m={m} rows={["billing"]} title="Unique billed customers" description="Weekly counts; the month total counts each customer once." />
      <Card>
        <CardHeader title={`Customers billed (${customers.length})`} description="Each invoice is listed under Invoices (Zoho) in the sidebar." />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Customer</th><th className="num">Invoices</th><th className="num">Value</th><th>Weeks</th><th>Last invoice</th></tr></thead>
            <tbody>
              {customers.length === 0 && <tr><td colSpan={5} className="text-slate-500">No customers billed this month.</td></tr>}
              {customers.map((c) => (
                <tr key={c.customerId ?? c.customerName}>
                  <td>{c.customerName}</td><td className="num">{c.invoices}</td><td className="num">{peso(Number(c.value))}</td>
                  <td>{c.weeks}</td><td>{c.lastDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
