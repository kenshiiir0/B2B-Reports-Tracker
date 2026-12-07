/** Small shadcn-style primitives. Swap for real shadcn/ui components later (`npx shadcn add ...`). */
import type { ComponentProps, ReactNode } from "react";
import { nowInManila, periodLabel } from "@/lib/period";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)} {...p} />;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({ className, variant = "primary", ...p }: ComponentProps<"button"> & { variant?: "primary" | "outline" | "ghost" | "danger" }) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition disabled:opacity-50",
        variant === "primary" && "bg-brand text-brand-foreground hover:bg-teal-800",
        variant === "outline" && "border border-slate-300 bg-white hover:bg-slate-50",
        variant === "ghost" && "hover:bg-slate-100",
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
      className={cx("w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-teal-100", className)}
      {...p}
    />
  );
}

export function Select({ className, ...p }: ComponentProps<"select">) {
  return (
    <select
      className={cx("w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand", className)}
      {...p}
    />
  );
}

export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cx("w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand", className)}
      {...p}
    />
  );
}

export function Label({ className, ...p }: ComponentProps<"label">) {
  return <label className={cx("mb-1 block text-sm font-medium text-slate-700", className)} {...p} />;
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

/** Big month badge next to a page title: teal for the current month, amber for any other month. */
export function MonthBadge({ year, month }: { year: number; month: number }) {
  const now = nowInManila();
  const current = now.year === year && now.month === month;
  const past = year * 12 + month < now.year * 12 + now.month;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-base font-semibold",
        current ? "border-teal-200 bg-teal-50 text-teal-800" : "border-amber-300 bg-amber-50 text-amber-900",
      )}
    >
      {periodLabel(year, month)}
      <span className="text-xs font-medium uppercase tracking-wide opacity-70">
        {current ? "this month" : past ? "past month" : "future month"}
      </span>
    </span>
  );
}

export function PageTitle({ title, subtitle, period, action }: {
  title: string; subtitle?: ReactNode; period?: { year: number; month: number }; action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {period && <MonthBadge {...period} />}
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Progress bar coloured by % of target. */
export function Progress({ actual, target }: { actual: number; target: number }) {
  const p = target > 0 ? Math.min(100, (actual / target) * 100) : 0;
  const color = p >= 100 ? "bg-green-600" : p >= 70 ? "bg-teal-600" : p >= 40 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={cx("h-full rounded-full", color)} style={{ width: `${p}%` }} />
    </div>
  );
}

export { cx };
