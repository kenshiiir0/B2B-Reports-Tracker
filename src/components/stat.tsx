import type { ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./navigation-links";
import { percent, pct } from "@/lib/format";
import { Card, Progress, cx } from "./ui";

const ICON_TONES: Partial<Record<IconName, string>> = {
  tlb: "bg-blue-50 text-blue-800",
  billing: "bg-teal-50 text-teal-800",
  calls: "bg-amber-50 text-amber-800",
};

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
    <Card className={cx("flex h-full flex-col p-4 sm:p-5", href && "transition hover:border-[#a894ec] hover:shadow-md motion-safe:hover:-translate-y-0.5", accent && "border-[#d8cbf9] bg-[#fbf9ff]")}>
      {(icon || href) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {icon && (
            <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-xl", ICON_TONES[icon] ?? "bg-brand-soft text-brand")}>
              <Icon name={icon} className="size-[19px]" />
            </span>
          )}
          {href && <span aria-hidden="true" className="ml-auto text-lg leading-none text-brand">↗</span>}
        </div>
      )}
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <p className="mt-1 text-[clamp(1.55rem,2.1vw,2.15rem)] leading-tight font-bold tracking-[-0.045em] break-words text-ink tabular-nums">{shown}</p>
      {hasTarget && fmt && (
        <>
          <div className="mt-2 mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-600">
            <span>{target > 0 ? `Target ${fmt(target)}` : "No target set"}</span>
            {target > 0 && <span className="font-bold text-ink tabular-nums">{pct(actual, target)}</span>}
          </div>
          {target > 0 && (
            <div className="mt-auto">
              <Progress actual={actual} target={target} pace={pace} />
              {status && <span className={cx("mt-2.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", status.tone)}>{status.label}</span>}
            </div>
          )}
        </>
      )}
      {sub && <p className={cx("text-xs text-slate-500", hasTarget ? "mt-2" : "mt-1.5")}>{sub}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block min-w-0 rounded-2xl">{body}</Link> : body;
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 3 | 4 }) {
  return <div className={cx("grid gap-3 sm:grid-cols-2 sm:gap-4", cols === 4 ? "lg:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-3")}>{children}</div>;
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
            <span className="inline-block h-3 w-0.5 rounded bg-slate-500" /> where they should be today ({percent(pace)})
          </span>
        )}
      </div>
      <ol className="divide-y divide-slate-100">
        {ranked.map((r, i) => {
          const name = r.href ? <Link href={r.href} className="hover:text-brand hover:underline">{r.name}</Link> : r.name;
          const status = paceStatus(r.actual, r.target, pace);
          return (
            <li key={r.name} className="grid grid-cols-[1rem_minmax(3rem,1fr)_minmax(2rem,1fr)_auto] items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-5 text-sm sm:grid-cols-[1.5rem_8rem_1fr_9rem_6.5rem]">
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

/** The same ranking for people without a target: highest number first, bars relative to the highest. `share` only for numbers that add up (sales). */
export function ValueRankBars({ title, description, rows, fmt, share }: {
  title: string; description?: string; rows: { name: string; value: number }[]; fmt: (n: number) => string; share?: boolean;
}) {
  const ranked = [...rows].sort((a, b) => b.value - a.value);
  const top = Math.max(0, ranked[0]?.value ?? 0);
  const total = ranked.reduce((n, r) => n + r.value, 0);
  return (
    <Card className="min-w-0">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {!ranked.length && <p className="px-5 py-4 text-sm text-slate-600">No sales this month yet.</p>}
      <ol className="divide-y divide-slate-100">
        {ranked.map((r, i) => {
          const first = top > 0 && r.value === top;
          return (
            <li key={r.name} className="grid grid-cols-[1.25rem_minmax(5rem,1fr)_minmax(2rem,1fr)_auto] items-center gap-2 px-4 py-2.5 text-sm sm:grid-cols-[1.5rem_10rem_1fr_7rem_4rem] sm:gap-3 sm:px-5">
              <span className="text-xs font-semibold text-slate-500">{i + 1}</span>
              <span className="truncate font-medium text-slate-800" title={r.name}>{r.name}</span>
              <span className="h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <span className={cx("block h-full rounded-full", first ? "bg-green-600" : "bg-brand")} style={{ width: `${top > 0 ? Math.max(0, (r.value / top) * 100) : 0}%` }} />
              </span>
              <span className={cx("text-right font-semibold tabular-nums", first ? "text-green-800" : "text-slate-800")}>{fmt(r.value)}</span>
              <span className="hidden text-right text-xs text-slate-500 tabular-nums sm:block">{share && total > 0 ? percent(r.value / total) : ""}</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
