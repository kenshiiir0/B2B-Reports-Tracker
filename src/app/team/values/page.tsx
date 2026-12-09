import { TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { RevenueTst } from "@/components/tst";
import { monthPace } from "@/lib/period";

export default async function TeamValues({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams, "team.values");
  return (
    <div className="space-y-6">
      <TeamTitle title="Revenue" year={year} month={month} />
      <TeamSummary label="revenue" icon="revenue" money rows={rows} total={total} pick={(m) => m.values} target={(m) => m.target.values} year={year} month={month} />
      <RevenueTst rows={rows} total={total} pace={monthPace(year, month)} />
    </div>
  );
}
