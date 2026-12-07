import { CallsFilter } from "@/components/calls-filter";
import { TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { CountTst } from "@/components/tst";
import { callsDescription } from "@/lib/metrics";
import { workingDaysLeft } from "@/lib/period";

export default async function TeamCalls({ searchParams }: { searchParams: Promise<{ ym?: string; calls?: string }> }) {
  const allCalls = (await searchParams).calls === "all";
  const { year, month, rows, total } = await loadTeam(searchParams, { allCalls });
  return (
    <div className="space-y-6">
      <TeamTitle title="Effective Calls" year={year} month={month} filter={<CallsFilter all={allCalls} />} />
      <TeamSummary label="effective calls" icon="calls" rows={rows} total={total} pick={(m) => m.calls} target={(m) => m.target.calls} year={year} month={month} />
      <CountTst
        title={allCalls ? "EFFECTIVE CALLS (ALL DIAL ATTEMPTS)" : "EFFECTIVE CALLS"} tone="calls"
        rows={rows} total={total} daysLeft={workingDaysLeft(year, month)}
        pick={(m) => m.calls} target={(m) => m.target.calls}
        note={`Distinct customers called per week; TOTAL ACH counts a customer once for the month. ${callsDescription(allCalls)}`}
      />
    </div>
  );
}
