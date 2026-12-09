import type { ReactNode } from "react";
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
import { Card, CardHeader, Progress, cx } from "./ui";

type Key = "values" | "tlb" | "billing" | "calls";
const TRACKERS: { key: Key; label: string; fmt: (n: number) => string }[] = [
  { key: "values", label: "Revenue", fmt: peso },
  { key: "tlb", label: "TLB", fmt: num },
  { key: "billing", label: "Billing Efficiency", fmt: num },
  { key: "calls", label: "Effective Calls", fmt: num },
];

export const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** Place of `id` when reps are sorted by % of target (reps without a target last, then by amount). */
function teamRank(all: RepMetrics[], id: number, key: Key) {
  const score = (m: RepMetrics) => (m.target[key] > 0 ? m[key].total / m.target[key] : -1);
  const sorted = [...all].sort((a, b) => score(b) - score(a) || b[key].total - a[key].total);
  return sorted.findIndex((m) => m.userId === id) + 1;
}

/** Row of every employee: initials, name, revenue vs target. The selected one is highlighted; each opens that person. */
export function PeopleStrip({ reps, metrics, selected, year, month }: {
  reps: Rep[]; metrics: Map<number, RepMetrics>; selected: number; year: number; month: number;
}) {
  const pace = monthPace(year, month);
  const ym = ymString(year, month);
  return (
    <nav aria-label="Employees" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
      {reps.map((r) => {
        const m = metrics.get(r.id)!;
        const on = r.id === selected;
        return (
          <Link
            key={r.id}
            href={`/admin/team?rep=${r.id}&ym=${ym}`}
            aria-current={on ? "page" : undefined}
            className={cx(
              "group rounded-xl border bg-white p-3 shadow-sm transition",
              on ? "border-teal-500 ring-2 ring-teal-500/20" : "border-slate-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md",
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                on ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600 group-hover:bg-teal-50 group-hover:text-teal-700")}>
                {initials(r.shortName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{r.shortName}</p>
                <p className="text-xs text-slate-500 tabular-nums">{pct(m.values.total, m.target.values)} of revenue target</p>
              </div>
            </div>
            <div className="mt-3"><Progress actual={m.values.total} target={m.target.values} pace={pace} /></div>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * One employee's month on the Team page: a profile banner, the four targets, where they stand in the team,
 * day by day, week by week, commitments and New Brands.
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
  const withTarget = TRACKERS.filter((t) => m.target[t.key] > 0);
  const onTrack = withTarget.filter((t) => {
    const s = paceStatus(m[t.key].total, m.target[t.key], pace);
    return s && (s.label === "On pace" || s.label === "Target hit");
  }).length;
  const revenueRank = m.target.values || m.values.total ? teamRank(team, rep.id, "values") : null;

  return (
    <div className="space-y-8">
      {/* Profile banner */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-6 p-6">
          <div className="flex items-center gap-4">
            <span className="flex size-16 items-center justify-center rounded-full bg-teal-500 text-2xl font-bold text-slate-950 ring-4 ring-white/10">
              {initials(rep.shortName)}
            </span>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">{rep.fullName}</h2>
              <p className="text-sm text-slate-300">Sales rep · goes by {rep.shortName}</p>
              {withTarget.length > 0 && !future && (
                <span className={cx("mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  onTrack === withTarget.length ? "bg-green-400/20 text-green-200" : onTrack > 0 ? "bg-amber-400/20 text-amber-200" : "bg-red-400/20 text-red-200")}>
                  On track in {onTrack} of {withTarget.length} trackers
                </span>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
            <BannerStat label="Revenue this month" value={peso(m.values.total)} />
            <BannerStat label="Of revenue target" value={pct(m.values.total, m.target.values)} />
            <BannerStat label="Team rank" value={revenueRank ? ordinal(revenueRank) : "—"} sub={revenueRank ? `of ${team.length}, by revenue` : undefined} />
            <BannerStat label="Working days left" value={num(daysLeft)} sub={future ? "month not started" : daysLeft ? "Mon–Sat, today included" : "month is over"} />
          </dl>
        </div>
      </section>

      <Section title="Targets" note={pace > 0 && pace < 1 ? `The grey line on each bar is where ${rep.shortName} should be today (${percent(pace)} of the month done).` : undefined}>
        <KpiCards m={m} pace={pace} />
      </Section>

      <Section title="Standing in the team" note={`Compared with the other ${team.length - 1} reps this month.`}>
        <Card>
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Tracker</th><th className="num">Achieved</th><th className="num">Target</th><th className="num">Progress</th>
                  <th>Status</th><th className="num">Still to go</th><th className="num">Per working day</th>
                  <th className="num">Share of team</th><th className="text-center">Rank</th>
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
                      <td>{status ? <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span> : <span className="text-xs text-slate-400">{target ? "—" : "no target set"}</span>}</td>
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
            Rank is by progress (% of target). &ldquo;Per working day&rdquo; is what&apos;s still to go spread over the days left.
          </p>
        </Card>
      </Section>

      {!future && (
        <Section
          title="Day by day"
          action={<Link href={`/admin/reps/${rep.id}?ym=${ymString(year, month)}`} className="text-sm font-medium text-brand hover:underline">See {rep.shortName}&apos;s invoices →</Link>}
        >
          <Card>
            <div className="grid gap-4 border-b border-slate-100 px-5 py-4 sm:grid-cols-3">
              <Mini label="Days with sales" value={num(daysBilled)} sub={daysBilled ? `about ${peso(m.values.total / daysBilled)} a day` : "no sales yet"} />
              <Mini
                label="Best day" value={bestDay ? peso(bestDay.sales) : "—"}
                sub={bestDay ? new Date(`${bestDay.date}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric" }) : undefined}
              />
              <Mini
                label="Days ranked 1st" value={num(days.filter((d) => d.rank === 1).length)}
                sub={daysBilled ? `usually ${ordinal(Math.round(days.reduce((a, d) => a + (d.rank ?? 0), 0) / daysBilled) || 1)} in the team` : undefined}
              />
            </div>
            <div className="p-5"><RepDays days={days} asOf={asOf} /></div>
          </Card>
        </Section>
      )}

      <Section title="Week by week">
        <ActivityTable m={m} title="All four trackers" description="W1 = 1–7, W2 = 8–14, W3 = 15–21, W4 = 22 to month end. Billing and Calls count each customer once in the month total." />
        <ValuesTable m={m} year={year} month={month} />
        <NewBrandsTable m={m} />
      </Section>
    </div>
  );
}

function Section({ title, note, action, children }: { title: string; note?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          {note && <p className="text-sm text-slate-500">{note}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

function BannerStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
      {sub && <dd className="text-xs text-slate-400">{sub}</dd>}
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
