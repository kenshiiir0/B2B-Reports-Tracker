import type { ReactNode } from "react";
import Link from "next/link";
import { getMonthlyMetrics, grandTotal, type RepMetrics, type Weekly } from "@/lib/metrics";
import { num, percent, peso } from "@/lib/format";
import { monthPace, parsePeriod, workingDaysLeft, ymString } from "@/lib/period";
import type { PageKey } from "@/lib/access";
import { requirePage } from "@/lib/rbac";
import { MonthPicker } from "./month-picker";
import type { IconName } from "./navigation-links";
import { paceStatus, RankBars, StatGrid, StatTile } from "./stat";
import { PageTitle } from "./ui";

export type TeamRow = { id: number; name: string; href?: string; m: RepMetrics };

/** Shared loader for the team tracker pages; `page` is the access point of the calling page. */
export async function loadTeam(searchParams: Promise<{ ym?: string }>, page: PageKey) {
  await requirePage(page);
  const { year, month } = parsePeriod((await searchParams).ym);
  const { reps, metrics } = await getMonthlyMetrics(year, month);
  // names are plain text: each person's view is the employee switcher on the Overview
  const rows: TeamRow[] = reps.map((r) => ({ id: r.id, name: r.shortName, m: metrics.get(r.id)! }));
  return { year, month, rows, total: grandTotal(rows.map((r) => r.m)) };
}

export function TeamTitle({ title, year, month, filter }: { title: string; year: number; month: number; filter?: ReactNode }) {
  return (
    <PageTitle
      title={title}
      eyebrow="Team trackers"
      period={{ year, month }}
      action={<div className="flex flex-wrap items-center gap-2"><MonthPicker value={ymString(year, month)} />{filter}</div>}
    />
  );
}

export function RepName({ row }: { row: { name: string; href?: string } }) {
  return row.href ? <Link href={row.href} className="font-medium text-brand hover:underline">{row.name}</Link> : <>{row.name}</>;
}

/**
 * Above each team tracker: team total vs target (with the on-pace check), balance to do with the
 * daily amount needed, how many reps are on pace, and the reps ranked by % of target.
 */
export function TeamSummary({ label, icon, rows, total, pick, target, money, year, month, extra }: {
  label: string; icon: IconName; rows: TeamRow[]; total: RepMetrics;
  pick: (m: RepMetrics) => Weekly; target: (m: RepMetrics) => number; money?: boolean; year: number; month: number;
  /** an extra tile at the end of the row (e.g. People called today) */
  extra?: ReactNode;
}) {
  const fmt = money ? peso : num;
  const pace = monthPace(year, month);
  const daysLeft = workingDaysLeft(year, month);
  const achieved = pick(total).total;
  const goal = target(total);
  const btd = Math.max(0, goal - achieved);
  const withTarget = rows.filter((r) => target(r.m) > 0);
  const onPace = withTarget.filter((r) => {
    const s = paceStatus(pick(r.m).total, target(r.m), pace);
    return s && (s.label === "On pace" || s.label === "Target hit");
  }).length;
  return (
    <div className="space-y-4">
      <StatGrid cols={extra ? 4 : 3}>
        <StatTile label={`Team ${label}`} icon={icon} actual={achieved} target={goal} fmt={fmt} pace={pace} accent />
        <StatTile
          label="Balance to do (BTD)" icon="target" value={fmt(btd)}
          sub={daysLeft ? <>about <b className="text-slate-700">{fmt(Math.ceil(btd / daysLeft))}</b> per working day · {daysLeft} day{daysLeft === 1 ? "" : "s"} left (Mon–Sat)</> : "Month is over"}
        />
        <StatTile
          label="Reps on pace" icon="billing" value={<>{onPace}<span className="text-lg font-semibold text-slate-400"> / {withTarget.length}</span></>}
          sub={pace > 0 && pace < 1 ? `On pace = at least ${percent(pace)} of target by today` : "Reps who reached their target"}
        />
        {extra}
      </StatGrid>
      <RankBars
        title="Ranking by % of target" fmt={fmt} pace={pace}
        rows={rows.map((r) => ({ name: r.name, href: r.href, actual: pick(r.m).total, target: target(r.m) }))}
      />
    </div>
  );
}

