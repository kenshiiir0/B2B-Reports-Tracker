import { amount, DivisionRankings, DivisionTable, DivisionWeekly, HospitalPage, loadHospital } from "@/components/hospital";
import { Card, CardHeader, ReportScroll } from "@/components/ui";
import { num, peso } from "@/lib/format";
import type { HospitalRow } from "@/lib/hospital";
import { dateOnly, weekdayName } from "@/lib/rank-format";

const revenue = (r: HospitalRow) => r.revenue;

export default async function HospitalRevenue({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const data = await loadHospital(searchParams);
  const { h } = data;
  return (
    <HospitalPage title="Revenue" data={data}>
      <DivisionTable h={h} title="Revenue by division" description="Sales per week (₱)." what="sales" pick={revenue} showShare />
      <DivisionRankings h={h} what="sales" fmt={peso} pick={revenue} showShare />
      <DivisionWeekly h={h} title="weekly sales" note="Highest sales first (₱)." what="sales" pick={revenue} showShare />
      <Card>
        <CardHeader title="Sales per day" description="Days with hospital invoices, newest first (₱)." />
        <ReportScroll label="Sales per day">
          <table className="data min-w-[36rem]">
            <thead>
              <tr>
                <th scope="col">Date</th><th scope="col">Day</th>
                <th scope="col" className="num">HOS</th><th scope="col" className="num">TeleSales</th>
                <th scope="col" className="num">Total</th><th scope="col" className="num">Invoices</th>
              </tr>
            </thead>
            <tbody>
              {h.days.map((d) => (
                <tr key={d.date}>
                  <td className="font-semibold">{dateOnly(d.date)}</td><td>{weekdayName(d.date)}</td>
                  <td className="num">{amount(d.HOS)}</td><td className="num">{amount(d.TeleSales)}</td>
                  <td className="num font-semibold">{amount(d.total)}</td><td className="num">{num(d.invoices)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ReportScroll>
      </Card>
    </HospitalPage>
  );
}
