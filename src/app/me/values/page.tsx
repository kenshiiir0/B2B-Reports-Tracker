import { loadRep, RepTitle, RepTrackerSummary } from "@/components/rep-dashboard";
import { ValuesTable } from "@/components/tracker";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function MyValues({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requirePage("me.values");
  const { year, month } = parsePeriod((await searchParams).ym);
  const { m } = await loadRep(user.id, year, month);
  return (
    <div className="space-y-6">
      <RepTitle title="Revenue" year={year} month={month} />
      <RepTrackerSummary label="Revenue" icon="revenue" money actual={m.values.total} target={m.target.values} year={year} month={month} />
      <ValuesTable m={m} editable stats={false} year={year} month={month} />
    </div>
  );
}
