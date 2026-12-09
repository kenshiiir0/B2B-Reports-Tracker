"use client";
import { useState } from "react";
import { num, peso } from "@/lib/format";
import { dateOnly, weekdayName } from "@/lib/rank-format";
import type { RepDay } from "@/lib/rep-days";
import { DAY_WEEKS, RankPill } from "./company-ranking-days";

const CELL = "px-3 align-middle";
const dash = <span className="text-slate-400">—</span>;

/** One employee's sales per day, one sheet week at a time (opens on the week of `asOf`); rank = place among the reps who billed that day. */
export function RepDays({ days, asOf, name }: { days: RepDay[]; asOf: string; name: string }) {
  const lastDay = Number(asOf.slice(8));
  const ym = asOf.slice(0, 8); // "YYYY-MM-"
  const [week, setWeek] = useState(DAY_WEEKS.findLast((x) => x.from <= lastDay)!.w);
  const sel = DAY_WEEKS.find((x) => x.w === week)!;
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monthEnd = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const rows = Array.from({ length: Math.min(sel.to, monthEnd) - sel.from + 1 }, (_, k) => {
    const date = `${ym}${String(sel.from + k).padStart(2, "0")}`;
    return byDate.get(date) ?? { date, sales: 0, invoices: 0, customers: 0, rank: null, of: 0 };
  });
  const weekTotal = rows.reduce((a, d) => a + d.sales, 0);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">{name}&apos;s sales per day</h3>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="tablist">
          {DAY_WEEKS.map((x) => (
            <button
              key={x.w}
              type="button"
              role="tab"
              aria-selected={week === x.w}
              onClick={() => setWeek(x.w)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${week === x.w ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {x.w}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[40rem] table-fixed text-sm">
          <colgroup><col className="w-28" /><col /><col className="w-44" /><col className="w-24" /><col className="w-28" /><col className="w-36" /></colgroup>
          <thead>
            <tr className="h-9 bg-slate-50 text-xs font-medium text-slate-500">
              <th className={`${CELL} text-left font-medium`}>Date</th>
              <th className={`${CELL} text-left font-medium`}>Day</th>
              <th className={`${CELL} text-right font-medium`}>Sales</th>
              <th className={`${CELL} text-right font-medium`}>Invoices</th>
              <th className={`${CELL} text-right font-medium`}>Customers</th>
              <th className={`${CELL} text-center font-medium`}>Rank in team</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.date} className="h-10 border-t border-slate-100">
                <td className={`${CELL} whitespace-nowrap text-slate-700`}>{dateOnly(d.date)}</td>
                <td className={`${CELL} whitespace-nowrap text-slate-500`}>{weekdayName(d.date)}</td>
                <td className={`${CELL} text-right tabular-nums`}>{d.sales ? peso(d.sales) : dash}</td>
                <td className={`${CELL} text-right tabular-nums`}>{d.invoices ? num(d.invoices) : dash}</td>
                <td className={`${CELL} text-right tabular-nums`}>{d.customers ? num(d.customers) : dash}</td>
                <td className={`${CELL} text-center`}><RankPill rank={d.rank} of={d.of || undefined} /></td>
              </tr>
            ))}
            <tr className="h-10 border-t border-slate-200 bg-slate-50 font-semibold">
              <td className={CELL} colSpan={2}>{sel.w} total</td>
              <td className={`${CELL} text-right tabular-nums`}>{weekTotal ? peso(weekTotal) : dash}</td>
              <td className={CELL} colSpan={3} />
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
