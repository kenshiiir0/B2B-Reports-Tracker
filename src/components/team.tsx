import type { ReactNode } from "react";
import Link from "next/link";
import { getMonthlyMetrics, grandTotal, type MetricOptions, type RepMetrics, type Weekly } from "@/lib/metrics";
import { num, pct } from "@/lib/format";
import { parsePeriod, WEEKS, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { MonthPicker } from "./month-picker";
import { Card, CardHeader, PageTitle, Progress } from "./ui";

export type TeamRow = { id: number; name: string; href?: string; m: RepMetrics };

/** Shared loader for the team tracker pages (admin + HR). Admins get links to each rep's drill-down. */
export async function loadTeam(searchParams: Promise<{ ym?: string }>, opts?: MetricOptions) {
  const user = await requireRole("admin", "hr");
  const { year, month } = parsePeriod((await searchParams).ym);
  const { reps, metrics } = await getMonthlyMetrics(year, month, undefined, opts);
  const ym = ymString(year, month);
  const rows: TeamRow[] = reps.map((r) => ({
    id: r.id,
    name: r.shortName,
    href: user.role === "admin" ? `/admin/reps/${r.id}?ym=${ym}` : undefined,
    m: metrics.get(r.id)!,
  }));
  return { year, month, rows, total: grandTotal(rows.map((r) => r.m)) };
}

export function TeamTitle({ title, year, month, filter }: { title: string; year: number; month: number; filter?: ReactNode }) {
  return (
    <PageTitle
      title={title}
      period={{ year, month }}
      subtitle="Whole team"
      action={<div className="flex items-center gap-2">{filter}<MonthPicker value={ymString(year, month)} /></div>}
    />
  );
}

export function RepName({ row }: { row: { name: string; href?: string } }) {
  return row.href ? <Link href={row.href} className="font-medium text-brand hover:underline">{row.name}</Link> : <>{row.name}</>;
}

/** Reps × W1–W4 table for one tracker, with month total, target, % and a progress bar. */
export function TeamWeeklyTable({ title, description, rows, total, pick, target, fmt = num, footnote }: {
  title: string; description?: string; rows: TeamRow[]; total: RepMetrics;
  pick: (m: RepMetrics) => Weekly; target: (m: RepMetrics) => number; fmt?: (n: number) => string; footnote?: ReactNode;
}) {
  const all = [...rows.map((r) => ({ ...r, isTotal: false })), { id: 0, name: "Grand Total", m: total, isTotal: true, href: undefined }];
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="overflow-x-auto">
        <table className="data">
          <thead>
            <tr><th>Rep</th>{WEEKS.map((w) => <th key={w} className="num">{w}</th>)}<th className="num">Month</th><th className="num">Target</th><th className="num">%</th><th className="w-40">Progress</th></tr>
          </thead>
          <tbody>
            {all.map((r) => {
              const w = pick(r.m);
              const t = target(r.m);
              return (
                <tr key={r.id} className={r.isTotal ? "total" : ""}>
                  <td>{r.isTotal ? r.name : <RepName row={r} />}</td>
                  {WEEKS.map((k) => <td key={k} className="num">{fmt(w[k])}</td>)}
                  <td className="num font-semibold">{fmt(w.total)}</td>
                  <td className="num">{fmt(t)}</td>
                  <td className="num">{pct(w.total, t)}</td>
                  <td><Progress actual={w.total} target={t} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footnote && <p className="px-5 py-3 text-xs text-slate-400">{footnote}</p>}
    </Card>
  );
}
