"use client";
import { useState } from "react";
import { peso } from "@/lib/format";
import { dateOnly, ordinal, weekdayName } from "@/lib/rank-format";
import { KEEP_CHANNEL } from "@/lib/config";
import type { CompanyRanking } from "@/lib/ranking";
import { ReportScroll } from "./ui";

export const DAY_WEEKS = [
  { w: "W1", from: 1, to: 7 }, { w: "W2", from: 8, to: 14 }, { w: "W3", from: 15, to: 21 }, { w: "W4", from: 22, to: 31 },
] as const;

const CELL = "px-4 align-middle";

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
 * One column per department with its sales that day (B2B first, then the month's order), then B2B's rank.
 * Every week always lists all its days; a day with no sales yet (or still to come) shows a dash.
 */
export function DayRanking({ days, asOf, channels }: { days: CompanyRanking["days"]; asOf: string; channels: string[] }) {
  const cols = [KEEP_CHANNEL, ...channels.filter((c) => c !== KEEP_CHANNEL)];
  const lastDay = Number(asOf.slice(8));
  const ym = asOf.slice(0, 8); // "YYYY-MM-"
  const [week, setWeek] = useState(DAY_WEEKS.findLast((x) => x.from <= lastDay)!.w);
  const sel = DAY_WEEKS.find((x) => x.w === week)!;
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monthEnd = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const rows = Array.from({ length: Math.min(sel.to, monthEnd) - sel.from + 1 }, (_, k) => {
    const date = `${ym}${String(sel.from + k).padStart(2, "0")}`;
    return byDate.get(date) ?? { date, b2b: 0, rank: null, of: 0, channels: {} as Record<string, number> };
  });

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">B2B ranking per day</h3>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-slate-50 p-0.5" role="group" aria-label="Reporting week">
          {DAY_WEEKS.map((x) => {
            return (
              <button
                key={x.w}
                type="button"
                aria-pressed={week === x.w}
                onClick={() => setWeek(x.w)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  week === x.w ? "bg-brand-soft text-brand-hover ring-1 ring-brand/20" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {x.w}
              </button>
            );
          })}
        </div>
      </div>
      <ReportScroll label="Daily sales by department" className="rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead>
            <tr className="h-10 border-b border-[#E2E8F0] bg-[#f7f6fb] text-[11px] tracking-wide text-slate-500 uppercase">
              <th className={`${CELL} text-left font-semibold`}>Date</th>
              <th className={`${CELL} text-left font-semibold`}>Day</th>
              {cols.map((c) => (
                <th key={c} className={`${CELL} text-right font-semibold ${c === KEEP_CHANNEL ? "bg-brand-soft text-brand-hover" : ""}`}>
                  {c === KEEP_CHANNEL ? "B2B sales" : c}
                </th>
              ))}
              <th className={`${CELL} text-center font-semibold`}>Rank</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const value = (c: string) => (c === KEEP_CHANNEL ? d.b2b : d.channels[c] ?? 0);
              const dayTop = Math.max(0, ...cols.map(value));
              return (
              <tr key={d.date} className="h-11 border-t border-slate-100 hover:bg-slate-50/70">
                <td className={`${CELL} whitespace-nowrap text-slate-700`}>{dateOnly(d.date)}</td>
                <td className={`${CELL} whitespace-nowrap text-slate-500`}>{weekdayName(d.date)}</td>
                {cols.map((c) => {
                  const v = value(c);
                  const lead = dayTop > 0 && v === dayTop;
                  return (
                    <td key={c} title={lead ? "Highest that day" : undefined} className={`${CELL} text-right whitespace-nowrap tabular-nums ${lead ? "bg-green-100 font-bold text-green-800" : c === KEEP_CHANNEL ? "bg-brand-soft/60 font-semibold text-slate-900" : "text-slate-700"}`}>
                      {v ? peso(v) : <span className="text-slate-400">—</span>}
                    </td>
                  );
                })}
                <td className={`${CELL} text-center whitespace-nowrap`}><RankPill rank={d.rank} of={d.of || undefined} /></td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </ReportScroll>
      <p className="mt-2 text-xs text-slate-600">Each department&apos;s sales that day (net of VAT). Rank = B2B&apos;s place among the departments that sold that day. Green = the highest department that day.</p>
    </section>
  );
}
