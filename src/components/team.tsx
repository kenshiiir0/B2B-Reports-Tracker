import type { ReactNode } from "react";
import Link from "next/link";
import { getMonthlyMetrics, grandTotal, type MetricOptions, type RepMetrics } from "@/lib/metrics";
import { parsePeriod, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { MonthPicker } from "./month-picker";
import { PageTitle } from "./ui";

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
