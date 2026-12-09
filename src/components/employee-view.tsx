import Link from "next/link";
import { num, percent, peso, pct } from "@/lib/format";
import type { Rep, RepMetrics } from "@/lib/metrics";
import { monthPace, monthRange, nowInManila, todayIso, workingDaysLeft, ymString } from "@/lib/period";
import { ordinal } from "@/lib/rank-format";
import type { RepDay } from "@/lib/rep-days";
import { RankPill } from "./company-ranking-days";
import { RepDays } from "./rep-days";
import { paceStatus } from "./stat";
import { ActivityTable, KpiCards, NewBrandsTable, ValuesTable } from "./tracker";
import { Card, CardHeader, cx } from "./ui";

type Key = "values" | "tlb" | "billing" | "calls";
const TRACKERS: { key: Key; label: string; fmt: (n: number) => string }[] = [
  { key: "values", label: "Revenue", fmt: peso },
  { key: "tlb", label: "TLB", fmt: num },
  { key: "billing", label: "Billing Efficiency", fmt: num },
  { key: "calls", label: "Effective Calls", fmt: num },
];

/** Place of `id` when reps are sorted by % of target (reps without a target last, then by amount). */
function teamRank(all: RepMetrics[], id: number, key: Key) {
  const score = (m: RepMetrics) => (m.target[key] > 0 ? m[key].total / m.target[key] : -1);
  const sorted = [...all].sort((a, b) => score(b) - score(a) || b[key].total - a[key].total);
  return sorted.findIndex((m) => m.userId === id) + 1;
}

/**
 * The admin Overview for one employee (?rep=<id>): their tiles, where they stand in the team,
 * sales per day, the four trackers by week, commitments and New Brands.
 */
export function EmployeeView({ rep, m, team, days, year, month }: {
  rep: Rep; m: RepMetrics; team: RepMetrics[]; days: RepDay[]; year: number; month: number;
}) {
  const pace = monthPace(year, month);
  const daysLeft = workingDaysLeft(year, month);
  const now = nowInManila();
  const asOf = year === now.year && month === now.month ? todayIso() : monthRange(year, month).end;
  const future = pace === 0;
  const teamTotal = (k: Key) => team.reduce((a, x) => a + x[k].total, 0);
  const daysBilled = days.filter((d) => d.sales > 0).length;
  const bestDay = days.reduce<RepDay | null>((b, d) => (d.sales > (b?.sales ?? 0) ? d : b), null);

  return (
    <div className="space-y-6">
      <KpiCards m={m} pace={pace} />

      <Card>
        <CardHeader
          title={`${rep.shortName} in the team`}
          description={`Rank = place among the ${team.length} reps by % of target. ${pace > 0 && pace < 1 ? `By today they should be at ${percent(pace)} of each target.` : ""}`}
          action={<Link href={`/admin/reps/${rep.id}?ym=${ymString(year, month)}`} className="text-sm font-medium text-brand hover:underline">Invoices and full page →</Link>}
        />
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Tracker</th><th className="num">Achieved</th><th className="num">Target</th><th className="num">% of target</th>
                <th>Pace</th><th className="num">Balance to do</th><th className="num">Needed per working day</th>
                <th className="num">Share of team</th><th className="text-center">Rank in team</th>
              </tr>
            </thead>
            <tbody>
              {TRACKERS.map(({ key, label, fmt }) => {
                const actual = m[key].total, target = m.target[key];
                const btd = Math.max(0, target - actual);
                const status = paceStatus(actual, target, pace);
                const total = teamTotal(key);
                return (
                  <tr key={key}>
                    <td className="font-medium">{label}</td>
                    <td className="num font-semibold">{fmt(actual)}</td>
                    <td className="num">{target ? fmt(target) : "—"}</td>
                    <td className="num">{pct(actual, target)}</td>
                    <td>{status ? <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span> : <span className="text-xs text-slate-400">{target ? "—" : "no target"}</span>}</td>
                    <td className="num">{target ? fmt(btd) : "—"}</td>
                    <td className="num">{target && daysLeft ? fmt(Math.ceil(btd / daysLeft)) : "—"}</td>
                    <td className="num">{total ? percent(actual / total) : "—"}</td>
                    <td className="text-center"><RankPill rank={target || actual ? teamRank(team, rep.id, key) : null} of={team.length} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          {daysLeft ? `${daysLeft} working days left (Mon–Sat, today counted).` : future ? "This month hasn't started." : "This month is over."}
          {" "}Billing Efficiency and Effective Calls count each customer once a month; the team share adds up the reps.
        </p>
      </Card>

      {!future && (
        <Card>
          <div className="grid gap-4 border-b border-slate-100 px-5 py-4 sm:grid-cols-3">
            <Mini label="Days billed" value={num(daysBilled)} sub={daysBilled ? `${peso(m.values.total / daysBilled)} per day billed` : "no sales yet"} />
            <Mini label="Best day" value={bestDay ? peso(bestDay.sales) : "—"} sub={bestDay ? new Date(`${bestDay.date}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "short", day: "numeric" }) : undefined} />
            <Mini label="Days first in the team" value={num(days.filter((d) => d.rank === 1).length)} sub={daysBilled ? `${ordinal(Math.round(days.reduce((a, d) => a + (d.rank ?? 0), 0) / daysBilled) || 1)} place on an average day` : undefined} />
          </div>
          <div className="p-5"><RepDays days={days} asOf={asOf} name={rep.shortName} /></div>
        </Card>
      )}

      <ActivityTable m={m} description="Weekly W1–W4 for this employee. Billing and Calls month total = unique customers across the month." />
      <ValuesTable m={m} year={year} month={month} />
      <NewBrandsTable m={m} />
    </div>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}
