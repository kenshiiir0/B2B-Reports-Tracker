"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { todayIso } from "@/lib/period";
import { Input, cx } from "./ui";

/**
 * From / To date filter for a list, inside the selected month (?from=&to=).
 * "Today" picks today (only when today is in that month); "Whole month" clears the filter.
 */
export function DateRangeFilter({ from, to, filtered, start, end }: { from: string; to: string; filtered: boolean; start: string; end: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const today = todayIso();
  const todayInMonth = today >= start && today <= end;

  const go = (f?: string, t?: string) => {
    const q = new URLSearchParams(params);
    if (f) q.set("from", f); else q.delete("from");
    if (t) q.set("to", t); else q.delete("to");
    q.delete("p");
    startTransition(() => router.push(`${pathname}?${q}`));
  };
  const chip = (active: boolean) =>
    cx("min-h-10 rounded-lg border px-3 text-sm font-semibold", active ? "border-brand bg-brand-soft text-brand" : "border-[#cac6d9] bg-white text-slate-700 hover:border-brand");

  return (
    <div className={cx("flex flex-wrap items-center gap-2", pending && "opacity-60")}>
      {todayInMonth && (
        <button type="button" className={chip(filtered && from === today && to === today)} onClick={() => go(today, today)}>Today</button>
      )}
      <button type="button" className={chip(!filtered)} onClick={() => go()}>Whole month</button>
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        From
        <Input type="date" className="w-40" value={from} min={start} max={end} onChange={(e) => e.target.value && go(e.target.value, to < e.target.value ? e.target.value : to)} />
      </label>
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        To
        <Input type="date" className="w-40" value={to} min={start} max={end} onChange={(e) => e.target.value && go(from > e.target.value ? e.target.value : from, e.target.value)} />
      </label>
    </div>
  );
}
