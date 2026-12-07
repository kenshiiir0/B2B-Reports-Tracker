import type { ReactNode } from "react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getMonthlyMetrics, type MetricOptions } from "@/lib/metrics";
import { ymString } from "@/lib/period";
import { InvoiceList } from "./invoice-list";
import { MonthPicker } from "./month-picker";
import { CardSkeleton } from "./skeleton";
import { ActivityTable, KpiCards, NewBrandsTable, ValuesTable } from "./tracker";
import { PageTitle } from "./ui";

export const REP_LINKS = { values: "/me/values", tlb: "/me/tlb", billing: "/me/billing", calls: "/calls" };

/** One rep's metrics for a month; 404 if the id isn't a rep. */
export async function loadRep(userId: number, year: number, month: number, opts?: MetricOptions) {
  const { reps, metrics } = await getMonthlyMetrics(year, month, [userId], opts);
  const rep = reps[0];
  if (!rep || rep.role !== "rep") notFound();
  return { rep, m: metrics.get(userId)! };
}

export function RepTitle({ title, year, month, action, filter }: {
  title: string; year: number; month: number; action?: ReactNode; filter?: ReactNode;
}) {
  return (
    <PageTitle
      title={title}
      period={{ year, month }}
      action={<div className="flex items-center gap-2">{filter}<MonthPicker value={ymString(year, month)} />{action}</div>}
    />
  );
}

/** Rep's own Overview: KPI tiles (each opens its tracker page) + the four trackers by week. */
export async function RepOverview({ userId, year, month }: { userId: number; year: number; month: number }) {
  const { rep, m } = await loadRep(userId, year, month);
  return (
    <div className="space-y-6">
      <RepTitle title={`Hi, ${rep.shortName}`} year={year} month={month} />
      <KpiCards m={m} links={REP_LINKS} />
      <ActivityTable m={m} />
    </div>
  );
}

/** Admin drill-down into one rep: everything on one page, read-only. */
export function RepFullView(props: {
  userId: number; year: number; month: number; page: number; path: string; query: Record<string, string | undefined>;
}) {
  const { userId, year, month, page, path, query } = props;
  return (
    <div className="space-y-6">
      <Suspense fallback={<CardSkeleton rows={8} />}>
        <RepFullTrackers userId={userId} year={year} month={month} />
      </Suspense>
      <Suspense fallback={<CardSkeleton rows={8} />}>
        <InvoiceList year={year} month={month} userId={userId} page={page} path={path} query={query} />
      </Suspense>
    </div>
  );
}

async function RepFullTrackers({ userId, year, month }: { userId: number; year: number; month: number }) {
  const { rep, m } = await loadRep(userId, year, month);
  return (
    <div className="space-y-6">
      <RepTitle title={`${rep.shortName} — rep view`} year={year} month={month} />
      <KpiCards m={m} />
      <ValuesTable m={m} year={year} month={month} />
      <ActivityTable m={m} rows={["tlb", "billing", "calls"]} title="TLB, Billing Efficiency, Effective Calls" />
      <NewBrandsTable m={m} />
    </div>
  );
}
