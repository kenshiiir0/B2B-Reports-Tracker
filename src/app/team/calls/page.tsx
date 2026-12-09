import { TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { CountTst } from "@/components/tst";
import { monthPace, workingDaysLeft } from "@/lib/period";

export default async function TeamCalls({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams, "team.calls");
  return (
    <div className="space-y-6">
      <TeamTitle title="Effective Calls" year={year} month={month} />
      <TeamSummary label="effective calls" icon="calls" rows={rows} total={total} pick={(m) => m.calls} target={(m) => m.target.calls} year={year} month={month} />
      <CountTst
        title="Effective Calls" pace={monthPace(year, month)} rows={rows} total={total} daysLeft={workingDaysLeft(year, month)}
        pick={(m) => m.calls} target={(m) => m.target.calls}
        note="Distinct customers called per week; Total ACH counts a customer once for the month."
      />
    </div>
  );
}
