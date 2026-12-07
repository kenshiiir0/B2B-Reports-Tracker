import { CallsFilter } from "@/components/calls-filter";
import { TeamTitle, TeamWeeklyTable, loadTeam } from "@/components/team";
import { callsDescription } from "@/lib/metrics";

export default async function TeamCalls({ searchParams }: { searchParams: Promise<{ ym?: string; calls?: string }> }) {
  const allCalls = (await searchParams).calls === "all";
  const { year, month, rows, total } = await loadTeam(searchParams, { allCalls });
  return (
    <div className="space-y-6">
      <TeamTitle title="Effective Calls" year={year} month={month} filter={<CallsFilter all={allCalls} />} />
      <TeamWeeklyTable
        title={allCalls ? "All dial attempts by week" : "Effective calls by week"} description={`Calls logged in the app. ${callsDescription(allCalls)}`}
        rows={rows} total={total} pick={(m) => m.calls} target={(m) => m.target.calls}
      />
    </div>
  );
}
