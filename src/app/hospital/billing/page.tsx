import { DivisionRankings, DivisionTable, DivisionWeekly, HospitalPage, loadHospital, TopTable } from "@/components/hospital";
import { Card, CardHeader } from "@/components/ui";
import { num } from "@/lib/format";
import type { HospitalRow } from "@/lib/hospital";

const billing = (r: HospitalRow) => r.billing;

export default async function HospitalBilling({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const data = await loadHospital(searchParams);
  const { h } = data;
  return (
    <HospitalPage title="Billing Efficiency" data={data}>
      <DivisionTable h={h} title="Billing Efficiency by division" description="Different customers billed. A customer counts once per week, and once in the month total, so weeks and rows do not add up to the total." what="customers billed" pick={billing} />
      <DivisionRankings h={h} what="customers billed" fmt={num} pick={billing} />
      <DivisionWeekly h={h} title="weekly customers billed" note="Each week counts different customers billed; Total counts a customer once for the month." what="customers billed" pick={billing} />
      <Card>
        <CardHeader title="Top customers" description="The 10 with the highest sales, whole Hospital Division." />
        <TopTable label="Top customers" first="Customer" second="Invoices" total={h.sales} rows={h.topCustomers.map((c) => ({ ...c, count: c.invoices }))} />
      </Card>
    </HospitalPage>
  );
}
