import type { ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./sidebar-links";
import { Card, Progress, cx } from "./ui";

/** On pace = achieved share of target ≥ share of the month's working days done. */
export function paceStatus(actual: number, target: number, pace: number) {
  if (!target) return null;
  const ratio = actual / target;
  if (ratio >= 1) return { label: "Target hit", tone: "bg-green-100 text-green-800" };
  if (pace <= 0) return null;
  const v = ratio / pace;
  if (v >= 1) return { label: "On pace", tone: "bg-teal-100 text-teal-800" };
  if (v >= 0.8) return { label: "Slightly behind", tone: "bg-amber-100 text-amber-800" };
  return { label: "Behind", tone: "bg-red-100 text-red-700" };
}

const pct = (a: number, t: number) => (t > 0 ? `${((a / t) * 100).toFixed(t > 0 && a / t < 0.1 ? 1 : 0)}%` : "—");

/**
 * KPI tile: icon + label, big number, "of <target>" with %, a progress bar with the pace marker and an
 * on-pace chip. Without a target it is a plain number tile (used for BTD, DT and counts).
 */
export function StatTile({ label, icon, value, actual, target, fmt, pace, href, sub, accent }: {
  label: string; icon?: IconName; value?: ReactNode; actual?: number; target?: number;
  fmt?: (n: number) => string; pace?: number; href?: string; sub?: ReactNode; accent?: boolean;
}) {
  const hasTarget = actual !== undefined && target !== undefined;
  const status = hasTarget && pace !== undefined ? paceStatus(actual, target, pace) : null;
  const shown = value ?? (actual !== undefined && fmt ? fmt(actual) : null);
  const body = (
    <Card className={cx("flex h-full flex-col p-5", href && "transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md", accent && "border-teal-200 bg-teal-50/40")}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-slate-600">
          {icon && <span className="flex size-7 items-center justify-center rounded-md bg-teal-50 text-teal-700"><Icon name={icon} className="size-4" /></span>}
          {label}
        </p>
        {status && <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span>}
      </div>
      <p className="mt-3 text-[28px] leading-none font-bold tracking-tight text-slate-900 tabular-nums">{shown}</p>
      {hasTarget && fmt && (
        <>
          <p className="mt-1.5 mb-3 text-xs text-slate-500">
            of {fmt(target)} target · <span className="font-semibold text-slate-700">{pct(actual, target)}</span>
          </p>
          <div className="mt-auto"><Progress actual={actual} target={target} pace={pace} /></div>
        </>
      )}
      {sub && <p className={cx("text-xs text-slate-500", hasTarget ? "mt-2" : "mt-1.5")}>{sub}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 3 | 4 }) {
  return <div className={cx("grid gap-4 sm:grid-cols-2", cols === 4 ? "xl:grid-cols-4" : "lg:grid-cols-3")}>{children}</div>;
}

/** Reps ranked by % of target, as horizontal bars with the pace marker. */
export function RankBars({ title, rows, fmt, pace }: {
  title: string; rows: { name: string; href?: string; actual: number; target: number }[]; fmt: (n: number) => string; pace: number;
}) {
  const ranked = [...rows].sort((a, b) => (b.target ? b.actual / b.target : -1) - (a.target ? a.actual / a.target : -1));
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
        {pace > 0 && pace < 1 && (
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="inline-block h-3 w-0.5 rounded bg-slate-500" /> where they should be today ({Math.round(pace * 100)}%)
          </span>
        )}
      </div>
      <ol className="divide-y divide-slate-100">
        {ranked.map((r, i) => {
          const name = r.href ? <Link href={r.href} className="hover:text-brand hover:underline">{r.name}</Link> : r.name;
          const status = paceStatus(r.actual, r.target, pace);
          return (
            <li key={r.name} className="grid grid-cols-[1.5rem_7rem_1fr_auto] items-center gap-3 px-5 py-2.5 text-sm sm:grid-cols-[1.5rem_8rem_1fr_9rem_6.5rem]">
              <span className="text-xs font-semibold text-slate-400">{i + 1}</span>
              <span className="truncate font-medium text-slate-800">{name}</span>
              <Progress actual={r.actual} target={r.target} pace={pace} />
              <span className="text-right text-xs text-slate-500 tabular-nums">
                <span className="font-semibold text-slate-800">{pct(r.actual, r.target)}</span>
                <span className="hidden sm:inline"> · {fmt(r.actual)}</span>
              </span>
              <span className="hidden text-right sm:block">
                {status ? <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span> : <span className="text-xs text-slate-400">no target</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
