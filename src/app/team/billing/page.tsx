import { TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { CountTst } from "@/components/tst";
import { monthPace, workingDaysLeft } from "@/lib/period";

export default async function TeamBilling({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams, "team.billing");
  return (
    <div className="space-y-6">
      <TeamTitle title="Billing Efficiency" year={year} month={month} />
      <TeamSummary label="billing efficiency" icon="billing" rows={rows} total={total} pick={(m) => m.billing} target={(m) => m.target.billing} year={year} month={month} />
      <CountTst
        title="Billing Efficiency" pace={monthPace(year, month)} rows={rows} total={total} daysLeft={workingDaysLeft(year, month)}
        pick={(m) => m.billing} target={(m) => m.target.billing}
        note="Each week counts distinct customers billed; Total ACH counts a customer once for the month."
      />
    </div>
  );
}
