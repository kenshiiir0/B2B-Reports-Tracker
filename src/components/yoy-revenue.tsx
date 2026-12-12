"use client";
import { useState } from "react";
import { peso } from "@/lib/format";
import type { Yoy, YoyMonth } from "@/lib/yoy";

/*
 * This year vs last year, whole B2B team: grouped columns (one pair per month) + the same numbers as a table.
 */
const PREV = "#8174a1";
const CUR = "#5839ce";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PLOT_H = 200;

/** ₱1.35M / ₱820K: axis and bar labels. */
function short(n: number) {
  if (n >= 1_000_000) return `₱${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 2).replace(/\.?0+$/, "")}M`;
  if (n >= 1_000) return `₱${Math.round(n / 1_000)}K`;
  return `₱${Math.round(n)}`;
}

/** Round axis top and 4 steps. */
function ticks(max: number) {
  if (max <= 0) return [0];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((v) => v >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => k * step);
}

function Change({ cur, prev }: { cur: number | null; prev: number }) {
  if (cur === null) return <span className="text-slate-400">—</span>;
  if (!prev) return <span className="text-slate-400">—</span>;
  const d = (cur - prev) / prev;
  const up = d >= 0;
  return (
    <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${up ? "text-green-700" : "text-red-700"}`}>
      <span aria-hidden="true">{up ? "▲" : "▼"}</span>
      <span className="sr-only">{up ? "up" : "down"}</span>
      {Math.abs(d * 100).toFixed(1)}%
    </span>
  );
}

const label = (m: YoyMonth) => `${MON[m.month - 1]}${m.upToDay ? ` 1–${m.upToDay}` : ""}`;

export function YoyRevenue({ data, selectedMonth }: { data: Yoy; selectedMonth?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const { year, months, ytd } = data;
  const max = Math.max(...months.map((m) => Math.max(m.prev, m.cur ?? 0)));
  const axis = ticks(max);
  const top = axis.at(-1) || 1;
  const h = (v: number) => (v / top) * PLOT_H;
  const ytdLabel = `Jan–${MON[ytd.throughMonth - 1]}${ytd.upToDay ? ` ${ytd.upToDay}` : ""}`;

  return (
    <div className="space-y-6 px-4 py-5 sm:px-6">
      {/* headline: year to date, same period */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">{ytdLabel}, same days in both years</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-bold tracking-tight text-ink tabular-nums">{peso(ytd.cur)}</span>
            <span className="text-sm text-slate-500">vs {peso(ytd.prev)} in {year - 1}</span>
            <Change cur={ytd.cur} prev={ytd.prev} />
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600" aria-label="Legend">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: PREV }} />{year - 1}</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: CUR }} />{year}</span>
        </div>
      </div>

      {!data.hasPrev && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">No {year - 1} invoices are loaded, so there is nothing to compare with yet.</p>
      )}

      {/* chart */}
      <figure aria-label={`B2B revenue per month, ${year} vs ${year - 1}`}>
        <div className="flex">
          <div className="relative w-14 shrink-0" style={{ height: PLOT_H }} aria-hidden="true">
            {axis.map((t) => (
              <span key={t} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400 tabular-nums" style={{ bottom: h(t) }}>{short(t)}</span>
            ))}
          </div>
          <div className="relative flex-1" style={{ height: PLOT_H }}>
            {axis.map((t) => (
              <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-slate-300" : "border-slate-100"}`} style={{ bottom: h(t) }} aria-hidden="true" />
            ))}
            <div className="absolute inset-0 flex">
              {months.map((m, k) => (
                <div
                  key={m.month}
                  className={`relative flex flex-1 items-end justify-center gap-0.5 rounded-t-md ${hover === k ? "bg-slate-100/70" : selectedMonth === m.month ? "bg-brand-soft/70" : ""}`}
                  onMouseEnter={() => setHover(k)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(k)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                  aria-label={`${label(m)}: ${year - 1} ${peso(m.prev)}, ${year} ${m.cur === null ? "not started" : peso(m.cur)}`}
                >
                  <div className="w-full max-w-5 rounded-t" style={{ height: h(m.prev), background: PREV }} />
                  <div className="w-full max-w-5 rounded-t" style={{ height: h(m.cur ?? 0), background: CUR }} />
                  {hover === k && (
                    <div className={`pointer-events-none absolute bottom-full z-10 mb-2 w-52 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg ${k > 8 ? "right-0" : k < 3 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>
                      <p className="mb-1.5 font-semibold text-slate-900">{label(m)}</p>
                      <p className="flex justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-slate-600"><span className="size-2 rounded-sm" style={{ background: PREV }} />{year - 1}</span><span className="tabular-nums text-slate-900">{peso(m.prev)}</span></p>
                      <p className="flex justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-slate-600"><span className="size-2 rounded-sm" style={{ background: CUR }} />{year}</span><span className="tabular-nums text-slate-900">{m.cur === null ? "—" : peso(m.cur)}</span></p>
                      <p className="mt-1.5 flex justify-between gap-3 border-t border-slate-100 pt-1.5"><span className="text-slate-600">Change</span><Change cur={m.cur} prev={m.prev} /></p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="ml-14 flex" aria-hidden="true">
          {months.map((m) => (
            <span key={m.month} className={`flex-1 pt-1.5 text-center text-[10px] sm:text-xs ${selectedMonth === m.month ? "font-semibold text-slate-900" : "text-slate-500"}`}>{MON[m.month - 1]}</span>
          ))}
        </div>
      </figure>

      {/* the same numbers as a table */}
      <details className="rounded-xl border border-line">
        <summary className="rounded-xl px-4 py-3 text-sm font-semibold text-brand-hover hover:bg-brand-soft">View monthly figures</summary>
        <div className="report-scroll" role="region" aria-label="Monthly revenue figures" tabIndex={0}>
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="h-9 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="px-3 text-left font-medium">Month</th>
              <th className="px-3 text-right font-medium">{year - 1}</th>
              <th className="px-3 text-right font-medium">{year}</th>
              <th className="px-3 text-right font-medium">Difference</th>
              <th className="px-3 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className={`h-9 border-t border-slate-100 ${selectedMonth === m.month ? "bg-teal-50/50" : ""}`}>
                <td className="px-3 whitespace-nowrap text-slate-700">{label(m)}</td>
                <td className="px-3 text-right tabular-nums text-slate-700">{m.prev ? peso(m.prev) : <span className="text-slate-400">—</span>}</td>
                <td className="px-3 text-right tabular-nums font-medium text-slate-900">{m.cur === null ? <span className="font-normal text-slate-400">—</span> : peso(m.cur)}</td>
                <td className="px-3 text-right tabular-nums text-slate-700">
                  {m.cur === null || !m.prev ? <span className="text-slate-400">—</span> : `${m.cur >= m.prev ? "+" : "−"}${peso(Math.abs(m.cur - m.prev))}`}
                </td>
                <td className="px-3 text-right"><Change cur={m.cur} prev={m.prev} /></td>
              </tr>
            ))}
            <tr className="h-10 border-t border-slate-200 bg-slate-50 font-semibold">
              <td className="px-3 text-slate-900">Year to date ({ytdLabel})</td>
              <td className="px-3 text-right tabular-nums text-slate-900">{peso(ytd.prev)}</td>
              <td className="px-3 text-right tabular-nums text-slate-900">{peso(ytd.cur)}</td>
              <td className="px-3 text-right tabular-nums text-slate-900">{ytd.prev ? `${ytd.cur >= ytd.prev ? "+" : "−"}${peso(Math.abs(ytd.cur - ytd.prev))}` : "—"}</td>
              <td className="px-3 text-right"><Change cur={ytd.cur} prev={ytd.prev} /></td>
            </tr>
          </tbody>
        </table>
        </div>
      </details>
    </div>
  );
}
