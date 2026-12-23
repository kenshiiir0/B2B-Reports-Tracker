import { DivisionRankings, DivisionTable, HospitalPage, loadHospital } from "@/components/hospital";
import { StatGrid, StatTile } from "@/components/stat";
import { num, percent, peso } from "@/lib/format";
import { ymString } from "@/lib/period";

export default async function HospitalOverview({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const data = await loadHospital(searchParams);
  const { h } = data;
  const q = `?ym=${ymString(data.year, data.month)}`;
  const change = h.previous ? (h.sales - h.previous) / h.previous : null;
  return (
    <HospitalPage title="Hospital overview" data={data}>
      <StatGrid>
        <StatTile label="Revenue" icon="revenue" value={peso(h.sales)} href={`/hospital/revenue${q}`}
          sub={change === null ? "No complete previous month to compare" : `${change >= 0 ? "+" : ""}${percent(change)} vs ${h.partial ? "the same days last month" : "the month before"}`} />
        <StatTile label="TLB" icon="tlb" value={num(h.products)} sub="Different products billed" href={`/hospital/tlb${q}`} />
        <StatTile label="Billing Efficiency" icon="billing" value={num(h.customers)} sub="Different customers billed" href={`/hospital/billing${q}`} />
        <StatTile label="Unpaid" icon="invoice" value={peso(h.unpaid)} sub={`Open balance on ${num(h.invoices)} invoices, with VAT`} href={`/hospital/invoices${q}`} />
      </StatGrid>
      <DivisionTable h={h} title="Sales by division" description="Sales per week (₱). The grand total is the HOSP line in the company ranking." what="sales" pick={(r) => r.revenue} showShare detail />
      <DivisionRankings h={h} what="sales" fmt={peso} pick={(r) => r.revenue} showShare />
    </HospitalPage>
  );
}
