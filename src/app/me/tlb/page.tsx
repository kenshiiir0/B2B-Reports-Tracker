import { loadRep, RepTitle, RepTrackerSummary } from "@/components/rep-dashboard";
import { ActivityTable, NewBrandsTable } from "@/components/tracker";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function MyTlb({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requirePage("me.tlb");
  const { year, month } = parsePeriod((await searchParams).ym);
  const { m } = await loadRep(user.id, year, month);
  return (
    <div className="space-y-6">
      <RepTitle title="TLB & New Brands" year={year} month={month} />
      <RepTrackerSummary label="TLB" icon="tlb" actual={m.tlb.total} target={m.target.tlb} year={year} month={month} />
      <ActivityTable m={m} rows={["tlb"]} title="Total Line Billed" description="Distinct items billed each week; the month counts an item once. Packaging and ₱0 lines included, as in the sheet." />
      <NewBrandsTable m={m} />
    </div>
  );
}
