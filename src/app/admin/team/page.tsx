import { EmployeeView, PeopleStrip } from "@/components/employee-view";
import { MonthPicker } from "@/components/month-picker";
import { Card, PageTitle } from "@/components/ui";
import { getMonthlyMetrics } from "@/lib/metrics";
import { parsePeriod, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";
import { getRepDays } from "@/lib/rep-days";

/** Team: every employee in a strip at the top, one person's month below (?rep=<id>; opens on the first rep). */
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
        title="Team performance"
        eyebrow="Team"
        period={{ year, month }}
        subtitle="Pick a person to see how their month is going."
        action={<MonthPicker value={ymString(year, month)} />}
      />
      {rep ? (
        <>
          <PeopleStrip reps={reps} metrics={metrics} selected={rep.id} year={year} month={month} />
          <EmployeeView rep={rep} m={metrics.get(rep.id)!} team={[...metrics.values()]} days={days} year={year} month={month} />
        </>
      ) : (
        <Card className="p-10 text-center text-sm text-slate-500">No active sales reps yet. Add them on Manage Accounts.</Card>
      )}
    </div>
  );
}
