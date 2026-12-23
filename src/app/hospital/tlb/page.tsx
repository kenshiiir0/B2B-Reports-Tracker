import { DivisionRankings, DivisionTable, DivisionWeekly, HospitalPage, loadHospital, TopTable } from "@/components/hospital";
import { Card, CardHeader } from "@/components/ui";
import { num } from "@/lib/format";
import type { HospitalRow } from "@/lib/hospital";

const tlb = (r: HospitalRow) => r.tlb;

export default async function HospitalTlb({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const data = await loadHospital(searchParams);
  const { h } = data;
  return (
    <HospitalPage title="TLB" data={data}>
      <DivisionTable h={h} title="TLB by division" description="Different products billed. A product counts once per week, and once in the month total, so weeks and rows do not add up to the total." what="TLB" pick={tlb} />
      <DivisionRankings h={h} what="TLB" fmt={num} pick={tlb} />
      <DivisionWeekly h={h} title="weekly TLB" note="Each week counts different products billed; Total counts a product once for the month." what="TLB" pick={tlb} />
      <Card>
        <CardHeader title="Top products" description="The 10 with the highest sales, whole Hospital Division." />
        <TopTable label="Top products" first="Product" second="Quantity" total={h.sales} rows={h.topProducts.map((p) => ({ ...p, count: p.quantity }))} />
      </Card>
    </HospitalPage>
  );
}
