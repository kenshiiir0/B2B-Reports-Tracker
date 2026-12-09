import { EmployeeView } from "@/components/employee-view";
import { MonthPicker } from "@/components/month-picker";
import { RepFilter } from "@/components/rep-filter";
import { PageTitle } from "@/components/ui";
import { getMonthlyMetrics } from "@/lib/metrics";
import { parsePeriod, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";
import { getRepDays } from "@/lib/rep-days";

/** Team: one employee's performance at a time (?rep=<id>; opens on the first rep). */
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string }> }) {
  await requirePage("admin.team");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const { reps, metrics } = await getMonthlyMetrics(year, month);
  const rep = reps.find((r) => r.id === Number(sp.rep)) ?? reps[0];
  const days = rep ? await getRepDays(year, month, rep.id) : [];

  return (
    <div className="space-y-6">
      <PageTitle
        title={rep ? `${rep.shortName}: performance` : "Team"}
        eyebrow="Team · employee view"
        period={{ year, month }}
        subtitle={rep ? `${rep.fullName}. Pick another name to switch.` : "No active reps yet."}
        action={
          <div className="flex items-center gap-2">
            {rep && <RepFilter reps={reps} value={String(rep.id)} noAll />}
            <MonthPicker value={ymString(year, month)} />
          </div>
        }
      />
      {rep && <EmployeeView rep={rep} m={metrics.get(rep.id)!} team={[...metrics.values()]} days={days} year={year} month={month} />}
    </div>
  );
}
