import type { ReactNode } from "react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { num, percent, peso } from "@/lib/format";
import { getMonthlyMetrics } from "@/lib/metrics";
import { monthPace, workingDaysLeft, ymString } from "@/lib/period";
import { InvoiceList } from "./invoice-list";
import { MonthPicker } from "./month-picker";
import { CardSkeleton } from "./skeleton";
import { ActivityTable, KpiCards, NewBrandsTable, ValuesTable } from "./tracker";
import type { IconName } from "./navigation-links";
import { StatGrid, StatTile } from "./stat";
import { PageTitle } from "./ui";

export const REP_LINKS = { values: "/me/values", tlb: "/me/tlb", billing: "/me/billing", calls: "/calls" };

/** One rep's metrics for a month; 404 if the id isn't a rep. */
export async function loadRep(userId: number, year: number, month: number) {
  const { reps, metrics } = await getMonthlyMetrics(year, month, [userId]);
  const rep = reps[0];
  if (!rep || !rep.isRep) notFound();
  return { rep, m: metrics.get(userId)! };
}

export function RepTitle({ title, year, month, action, filter, eyebrow = "My trackers", subtitle }: {
  title: string; year: number; month: number; action?: ReactNode; filter?: ReactNode; eyebrow?: string; subtitle?: ReactNode;
}) {
  return (
    <PageTitle
      title={title}
      eyebrow={eyebrow}
      subtitle={subtitle}
      period={{ year, month }}
      action={<div className="flex flex-wrap items-center gap-2"><MonthPicker value={ymString(year, month)} />{filter}{action}</div>}
    />
  );
}

/** Rep's own Overview: KPI tiles (each opens its tracker page) + the four trackers by week. */
export async function RepOverview({ userId, year, month }: { userId: number; year: number; month: number }) {
  const { rep, m } = await loadRep(userId, year, month);
  const pace = monthPace(year, month);
  const daysLeft = workingDaysLeft(year, month);
  return (
    <div className="space-y-6">
      <RepTitle
        title={`Hi, ${rep.shortName}`} eyebrow="My month" year={year} month={month}
        subtitle={pace > 0 && pace < 1
          ? `${percent(pace)} of the month's working days are done, ${daysLeft} left (Mon–Sat). The grey line on each bar is where you should be today.`
          : undefined}
      />
      <KpiCards m={m} links={REP_LINKS} pace={pace} />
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
      <RepTitle title={`${rep.shortName}: rep view`} eyebrow="Admin · rep drill-down" year={year} month={month} />
      <KpiCards m={m} pace={monthPace(year, month)} />
      <ValuesTable m={m} year={year} month={month} />
      <ActivityTable m={m} rows={["tlb", "billing", "calls"]} title="TLB, Billing Efficiency, Effective Calls" />
      <NewBrandsTable m={m} />
    </div>
  );
}

/** Top of each rep tracker page: achieved vs target (on-pace check), balance to do per day, where to be by today. */
export function RepTrackerSummary({ label, icon, actual, target, money, year, month, extra }: {
  label: string; icon: IconName; actual: number; target: number; money?: boolean; year: number; month: number;
  /** an extra tile at the end of the row (e.g. People called today) */
  extra?: ReactNode;
}) {
  const fmt = money ? peso : num;
  const pace = monthPace(year, month);
  const daysLeft = workingDaysLeft(year, month);
  const btd = Math.max(0, target - actual);
  return (
    <StatGrid cols={extra ? 4 : 3}>
      <StatTile label={label} icon={icon} actual={actual} target={target} fmt={fmt} pace={pace} accent />
      <StatTile
        label="Balance to do (BTD)" icon="target" value={fmt(btd)}
        sub={daysLeft ? <>about <b className="text-slate-700">{fmt(Math.ceil(btd / daysLeft))}</b> per working day · {daysLeft} left</> : "Month is over"}
      />
      <StatTile
        label="Where you should be today" icon="home" value={fmt(Math.round(target * pace))}
        sub={pace > 0 && pace < 1 ? `${percent(pace)} of target, because ${percent(pace)} of the working days are done` : pace >= 1 ? "Month is over" : "Month hasn't started"}
      />
      {extra}
    </StatGrid>
  );
}
