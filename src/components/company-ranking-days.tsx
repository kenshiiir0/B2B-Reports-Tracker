"use client";
import { useState } from "react";
import { peso } from "@/lib/format";
import { dateOnly, ordinal, weekdayName } from "@/lib/rank-format";
import type { CompanyRanking } from "@/lib/ranking";

export const DAY_WEEKS = [
  { w: "W1", from: 1, to: 7 }, { w: "W2", from: 8, to: 14 }, { w: "W3", from: 15, to: 21 }, { w: "W4", from: 22, to: 31 },
] as const;

const CELL = "px-3 align-middle whitespace-nowrap";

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
 * Days after `asOf` (still to come) are hidden behind "Show upcoming days"; a past day with no sales shows a dash.
 */
export function DayRanking({ days, asOf }: { days: CompanyRanking["days"]; asOf: string }) {
  const lastDay = Number(asOf.slice(8));
  const ym = asOf.slice(0, 8); // "YYYY-MM-"
  const [week, setWeek] = useState(DAY_WEEKS.findLast((x) => x.from <= lastDay)!.w);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const sel = DAY_WEEKS.find((x) => x.w === week)!;
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monthEnd = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const rows = Array.from({ length: Math.min(sel.to, monthEnd) - sel.from + 1 }, (_, k) => {
    const date = `${ym}${String(sel.from + k).padStart(2, "0")}`;
    return byDate.get(date) ?? { date, b2b: 0, rank: null, of: 0 };
  });
  const upcoming = rows.filter((d) => d.date > asOf).length;
  const shown = showUpcoming ? rows : rows.filter((d) => d.date <= asOf);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">B2B ranking per day</h3>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-slate-50 p-0.5" role="tablist">
          {DAY_WEEKS.map((x) => {
            return (
              <button
                key={x.w}
                type="button"
                role="tab"
                aria-selected={week === x.w}
                onClick={() => setWeek(x.w)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  week === x.w ? "bg-white text-[#0B7FB0] shadow-sm ring-1 ring-[#1EA0DA]/30" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {x.w}
              </button>
            );
          })}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
        <table className="w-full text-sm">
          <thead>
            <tr className="h-9 border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-slate-600">
              <th className={`${CELL} text-left font-semibold`}>Date</th>
              <th className={`${CELL} text-left font-semibold`}>Day</th>
              <th className={`${CELL} text-right font-semibold`}>B2B sales</th>
              <th className={`${CELL} text-center font-semibold`}>Rank</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => {
              const future = d.date > asOf;
              return (
                <tr key={d.date} className={`h-10 border-t border-slate-100 first:border-t-0 ${future ? "text-slate-400" : ""}`}>
                  <td className={`${CELL} ${future ? "" : "font-medium text-slate-800"}`}>{dateOnly(d.date)}</td>
                  <td className={`${CELL} ${future ? "" : "text-slate-500"}`}>{weekdayName(d.date)}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{d.b2b ? peso(d.b2b) : <span className="text-slate-400">—</span>}</td>
                  <td className={`${CELL} text-center`}><RankPill rank={d.rank} of={d.of || undefined} /></td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr><td colSpan={4} className="px-3 py-6 text-center text-sm text-slate-500">No days so far in {week}.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {upcoming > 0 && (
        <button
          type="button"
          onClick={() => setShowUpcoming((v) => !v)}
          className="mt-2 text-xs font-medium text-[#0B7FB0] hover:underline"
        >
          {showUpcoming ? "Hide upcoming days" : `Show upcoming days (${upcoming})`}
        </button>
      )}
    </section>
  );
}
