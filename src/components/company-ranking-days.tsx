"use client";
import { useState } from "react";
import { peso } from "@/lib/format";
import { dateOnly, ordinal, weekdayName } from "@/lib/rank-format";
import type { CompanyRanking } from "@/lib/ranking";

export const DAY_WEEKS = [
  { w: "W1", from: 1, to: 7 }, { w: "W2", from: 8, to: 14 }, { w: "W3", from: 15, to: 21 }, { w: "W4", from: 22, to: 31 },
] as const;

const CELL = "px-3 align-middle";

export function RankPill({ rank, of }: { rank: number | null; of?: number }) {
  if (!rank) return <span className="text-slate-400">—</span>;
  const tone = rank === 1 ? "bg-green-100 text-green-800" : rank <= 3 ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-800";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {ordinal(rank)}{of ? <span className="ml-1 font-normal opacity-70">of {of}</span> : null}
    </span>
  );
}

/**
 * B2B's rank per day, one sheet week (W1 = 1–7 … W4 = 22–end) at a time; opens on the week of `asOf`.
 * Every week always lists all its days; a day with no sales yet (or still to come) shows a dash.
 */
export function DayRanking({ days, asOf }: { days: CompanyRanking["days"]; asOf: string }) {
  const lastDay = Number(asOf.slice(8));
  const ym = asOf.slice(0, 8); // "YYYY-MM-"
  const [week, setWeek] = useState(DAY_WEEKS.findLast((x) => x.from <= lastDay)!.w);
  const sel = DAY_WEEKS.find((x) => x.w === week)!;
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monthEnd = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const rows = Array.from({ length: Math.min(sel.to, monthEnd) - sel.from + 1 }, (_, k) => {
    const date = `${ym}${String(sel.from + k).padStart(2, "0")}`;
    return byDate.get(date) ?? { date, b2b: 0, rank: null, of: 0 };
  });

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">B2B ranking per day</h3>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="tablist">
          {DAY_WEEKS.map((x) => {
            return (
              <button
                key={x.w}
                type="button"
                role="tab"
                aria-selected={week === x.w}
                onClick={() => setWeek(x.w)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  week === x.w ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {x.w}
              </button>
            );
          })}
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full table-fixed text-sm">
          <colgroup><col className="w-40" /><col /><col className="w-48" /><col className="w-40" /></colgroup>
          <thead>
            <tr className="h-9 bg-slate-50 text-xs font-medium text-slate-500">
              <th className={`${CELL} text-left font-medium`}>Date</th>
              <th className={`${CELL} text-left font-medium`}>Day</th>
              <th className={`${CELL} text-right font-medium`}>B2B sales</th>
              <th className={`${CELL} text-center font-medium`}>Rank</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.date} className="h-10 border-t border-slate-100">
                <td className={`${CELL} whitespace-nowrap text-slate-700`}>{dateOnly(d.date)}</td>
                <td className={`${CELL} whitespace-nowrap text-slate-500`}>{weekdayName(d.date)}</td>
                <td className={`${CELL} text-right tabular-nums`}>{d.b2b ? peso(d.b2b) : <span className="text-slate-400">—</span>}</td>
                <td className={`${CELL} text-center`}><RankPill rank={d.rank} of={d.of || undefined} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
