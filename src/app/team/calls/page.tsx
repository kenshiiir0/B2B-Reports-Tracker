import { CalledTodayTile, isCurrentMonth } from "@/components/called-today";
import { TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { CountTst } from "@/components/tst";
import { workingDaysLeft } from "@/lib/period";

export default async function TeamCalls({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams, "team.calls");
  return (
    <div className="space-y-6">
      <TeamTitle title="Effective Calls" year={year} month={month} />
      <TeamSummary label="effective calls" icon="calls" rows={rows} total={total} pick={(m) => m.calls} target={(m) => m.target.calls} year={year} month={month}
        extra={isCurrentMonth(year, month) ? <CalledTodayTile showReps /> : undefined} />
      <CountTst
        title="EFFECTIVE CALLS" tone="calls" rows={rows} total={total} daysLeft={workingDaysLeft(year, month)}
        pick={(m) => m.calls} target={(m) => m.target.calls}
        note="Distinct customers called per week; TOTAL ACH counts a customer once for the month."
      />
    </div>
  );
}
