import type { ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui";
import { peso, percent } from "@/lib/format";
import { dayLabel, ordinal } from "@/lib/rank-format";
import type { CompanyRanking as Ranking } from "@/lib/ranking";
import { DayRanking } from "./company-ranking-days";

function Stat({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{children}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

// Excel's default 3-colour scale (lowest red, 50th percentile yellow, highest green), as on the sheet's CONT column.
const RED = [248, 105, 107], YELLOW = [255, 235, 132], GREEN = [99, 190, 123];
function scaleColor(v: number, all: number[]) {
  const sorted = [...all].sort((a, b) => a - b);
  const min = sorted[0], max = sorted[sorted.length - 1];
  const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const mix = (a: number[], b: number[], t: number) => a.map((x, k) => Math.round(x + (b[k] - x) * Math.min(1, Math.max(0, t))));
  const c = v <= mid ? mix(RED, YELLOW, mid > min ? (v - min) / (mid - min) : 1) : mix(YELLOW, GREEN, max > mid ? (v - mid) / (max - mid) : 1);
  return `rgb(${c.join(",")})`;
}

const amount = (n: number) => (n ? Math.round(n).toLocaleString("en-PH") : "");
// Sheet-style cells (same borders as the TST blocks)
const XH = "border border-slate-400 px-3 py-1.5 text-center text-sm font-bold text-slate-900";
const XD = "border border-slate-300 px-3 py-1.5 text-sm tabular-nums";

/** The export pivot "Sum of Item Total" by CHANNEL × WEEK, with Grand Total and CONT (share). */
function ChannelPivot({ r }: { r: Ranking }) {
  // Weeks shown: every week of a past month; up to the current week this month.
  const lastWeek = Math.min(4, Math.ceil(Number(r.asOf.slice(8)) / 7));
  const weeks = (["W1", "W2", "W3", "W4"] as const).slice(0, lastWeek);
  const shares = r.pivot.map((p) => (r.companyTotal ? p.total / r.companyTotal : 0));
  const scale = [...shares, 1];
  const weekTotal = (w: (typeof weeks)[number]) => r.pivot.reduce((a, p) => a + p.weeks[w], 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${XH} text-left`} style={{ backgroundColor: "#DDEBF7" }}>Sum of Item Total</th>
            <th className={`${XH} text-left`} style={{ backgroundColor: "#DDEBF7" }} colSpan={weeks.length + 1}>WEEK</th>
            <th className={XH} />
          </tr>
          <tr>
            <th className={`${XH} min-w-36`}>CHANNEL</th>
            {weeks.map((w) => <th key={w} className={`${XH} min-w-32`}>{w}</th>)}
            <th className={`${XH} min-w-32`}>Grand Total</th>
            <th className={`${XH} min-w-20`}>CONT</th>
          </tr>
        </thead>
        <tbody>
          {r.pivot.map((p, k) => {
            const us = p.channel === "B2B";
            return (
              <tr key={p.channel} className={us ? "font-bold text-red-600" : "font-semibold text-slate-900"}>
                <td className={`${XD} text-center`}>{p.channel}</td>
                {weeks.map((w) => <td key={w} className={`${XD} text-right`}>{amount(p.weeks[w])}</td>)}
                <td className={`${XD} text-right`}>{amount(p.total)}</td>
                <td className={`${XD} text-right text-slate-900`} style={{ backgroundColor: scaleColor(shares[k], scale) }}>
                  {Math.round(shares[k] * 100)}%
                </td>
              </tr>
            );
          })}
          <tr className="font-bold text-slate-900" style={{ backgroundColor: "#DDEBF7" }}>
            <td className={`${XD} text-center`}>Grand Total</td>
            {weeks.map((w) => <td key={w} className={`${XD} text-right`}>{amount(weekTotal(w))}</td>)}
            <td className={`${XD} text-right`}>{amount(r.companyTotal)}</td>
            <td className={`${XD} text-right`} style={{ backgroundColor: scaleColor(1, scale) }}>100%</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Admin Overview: all departments' sales from Zoho, as the team's pivot, and B2B's place per day. */
export function CompanyRanking({ r }: { r: Ranking }) {
  return (
    <Card>
      <CardHeader
        title="Company ranking"
        description="All departments in Zoho Books: sales net of VAT (Sum of Item Total), voids excluded. Channel = the Zoho sales person's prefix; HOS and TeleSales count as HOSP."
      />
      {!r.complete ? (
        <p className="px-5 py-6 text-sm text-slate-500">
          The other departments' invoices for this month are still loading from Zoho Books
          {r.pending ? ` (${r.pending.toLocaleString("en-PH")} to go)` : ""}, so the ranking is hidden until it is complete.
        </p>
      ) : !r.order.length ? (
        <p className="px-5 py-6 text-sm text-slate-500">No company sales synced for this month yet.</p>
      ) : (
        <div className="space-y-6 px-5 py-5">
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 sm:grid-cols-4">
            <Stat label="B2B rank" sub={`up to ${dayLabel(r.asOf)}`}>
              {r.rank ? ordinal(r.rank) : "—"} <span className="text-base font-medium text-slate-500">of {r.order.length}</span>
            </Stat>
            <Stat label="B2B sales">{peso(r.b2b)}</Stat>
            <Stat label="Share of company">{r.companyTotal ? percent(r.b2b / r.companyTotal) : "0.00%"}</Stat>
            <Stat label="Company total">{peso(r.companyTotal)}</Stat>
          </div>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-700">All departments, same layout as the export pivot</h3>
            <ChannelPivot r={r} />
          </section>

          <DayRanking days={r.days} asOf={r.asOf} channels={r.order} />
        </div>
      )}
    </Card>
  );
}
