import { DivisionWeekly, HospitalPage, loadHospital } from "@/components/hospital";
import { StatGrid, StatTile, ValueRankBars } from "@/components/stat";
import { num, peso, percent } from "@/lib/format";

/** The TeleSales people only: who leads in sales, products and customers. */
export default async function TeleSalesLeaderboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const data = await loadHospital(searchParams);
  const { h } = data;
  const people = h.people.filter((p) => p.group === "TeleSales");
  const team = h.groups.find((g) => g.group === "TeleSales")!;
  const leader = people.find((p) => p.total > 0); // people are sorted by sales
  return (
    <HospitalPage title="TeleSales Leaderboard" data={data}>
      <StatGrid>
        <StatTile label="Top seller" icon="users" value={leader?.name ?? "—"} sub={leader ? `${peso(leader.total)} this month` : "No sales yet"} />
        <StatTile label="TeleSales revenue" icon="revenue" value={peso(team.total)} sub={h.sales ? `${percent(team.total / h.sales)} of Hospital Division sales` : undefined} />
        <StatTile label="TLB" icon="tlb" value={num(team.products)} sub="Different products billed" />
        <StatTile label="Billing Efficiency" icon="billing" value={num(team.customers)} sub={`Different customers billed · ${num(team.invoices)} invoices`} />
      </StatGrid>
      <ValueRankBars title="Ranking by sales" description="Share = part of TeleSales sales" fmt={peso} share rows={people.map((p) => ({ name: p.name, value: p.total }))} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ValueRankBars title="Ranking by TLB" description="Different products billed this month" fmt={num} rows={people.map((p) => ({ name: p.name, value: p.products }))} />
        <ValueRankBars title="Ranking by customers billed" description="Different customers billed this month" fmt={num} rows={people.map((p) => ({ name: p.name, value: p.customers }))} />
      </div>
      <DivisionWeekly h={h} only="TeleSales" title="weekly sales" note="Highest sales first (₱)." what="sales" pick={(r) => r.revenue} showShare />
    </HospitalPage>
  );
}
