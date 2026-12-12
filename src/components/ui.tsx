import type { ComponentProps, ReactNode } from "react";
import { nowInManila, periodLabel } from "@/lib/period";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("workspace-card", className)} {...p} />;
}

export function ReportScroll({ label, className, ...props }: ComponentProps<"div"> & { label: string }) {
  return <div className={cx("report-scroll", className)} role="region" aria-label={label} tabIndex={0} {...props} />;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
      <div className="min-w-0">
        <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({ className, variant = "primary", ...p }: ComponentProps<"button"> & { variant?: "primary" | "outline" | "ghost" | "danger" }) {
  return (
    <button
      className={cx(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50",
        variant === "primary" && "bg-brand text-brand-foreground hover:bg-brand-hover",
        variant === "outline" && "border border-line bg-white text-ink hover:bg-brand-soft",
        variant === "ghost" && "text-slate-700 hover:bg-brand-soft",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        className,
      )}
      {...p}
    />
  );
}

export function Input({ className, ...p }: ComponentProps<"input">) {
  return (
    <input
      className={cx("min-h-10 w-full max-w-full rounded-lg border border-[#cac6d9] bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-500 focus:border-brand", className)}
      {...p}
    />
  );
}

export function Select({ className, ...p }: ComponentProps<"select">) {
  return (
    <select
      className={cx("min-h-10 w-full max-w-full rounded-lg border border-[#cac6d9] bg-white px-3 py-2 text-sm text-ink focus:border-brand", className)}
      {...p}
    />
  );
}

export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cx("min-h-10 w-full max-w-full rounded-lg border border-[#cac6d9] bg-white px-3 py-2 text-sm text-ink focus:border-brand", className)}
      {...p}
    />
  );
}

export function Label({ className, ...p }: ComponentProps<"label">) {
  return <label className={cx("mb-1.5 block text-sm font-semibold text-ink", className)} {...p} />;
}

export function Badge({ tone = "slate", children }: { tone?: "slate" | "green" | "amber" | "red" | "teal"; children: ReactNode }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-green-100 text-green-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-800",
    teal: "bg-teal-100 text-teal-800",
  };
  return <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function MonthBadge({ year, month }: { year: number; month: number }) {
  const now = nowInManila();
  const current = now.year === year && now.month === month;
  const past = year * 12 + month < now.year * 12 + now.month;
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
        current ? "border-[#ded2ff] bg-brand-soft text-brand-hover" : "border-line bg-white text-slate-700",
      )}
    >
      {periodLabel(year, month)}
      <span className="border-l border-current/20 pl-2 font-medium">
        {current ? "this month" : past ? "past month" : "future month"}
      </span>
    </span>
  );
}

/** Page header: small section label (matches the sidebar group), title, month badge, subtitle, actions on the right. */
export function PageTitle({ title, subtitle, period, action, eyebrow }: {
  title: string; subtitle?: ReactNode; period?: { year: number; month: number }; action?: ReactNode; eyebrow?: string;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-line pb-5 sm:pb-6">
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-xs font-bold tracking-[0.12em] text-brand-hover uppercase">{eyebrow}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-3xl font-bold tracking-[-0.04em] break-words text-ink sm:text-[2.6rem] sm:leading-tight">{title}</h1>
          {period && <MonthBadge {...period} />}
        </div>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{subtitle}</p>}
      </div>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </header>
  );
}

/**
 * Progress bar. With `pace` (0–1, share of the month's working days done) the bar is coloured by
 * whether the rep is on pace, and a thin marker shows where they should be by today.
 */
export function Progress({ actual, target, pace }: { actual: number; target: number; pace?: number }) {
  const ratio = target > 0 ? actual / target : 0;
  const p = Math.max(0, Math.min(100, ratio * 100));
  const vsPace = pace ? ratio / pace : ratio;
  const color = ratio >= 1 ? "bg-green-600" : vsPace >= 1 ? "bg-brand" : vsPace >= 0.8 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="relative h-2 w-full rounded-full bg-slate-100">
      <div className={cx("h-full rounded-full", color)} style={{ width: `${p}%` }} />
      {pace !== undefined && pace > 0 && pace < 1 && (
        <span className="absolute -top-1 -bottom-1 w-0.5 rounded bg-slate-500" style={{ left: `${pace * 100}%` }} title={`Expected by today: ${(pace * 100).toFixed(2)}%`} />
      )}
    </div>
  );
}

export { cx };
