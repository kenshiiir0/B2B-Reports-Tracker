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

const amount = (n: number) => (n ? Math.round(n).toLocaleString("en-PH") : "—");
const TH = "border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold whitespace-nowrap text-slate-600";
const TD = "border-b border-slate-100 px-3 py-2.5 text-sm whitespace-nowrap tabular-nums";
const FOOT = "border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm font-bold whitespace-nowrap tabular-nums text-[#0F172A]";

/** Share of company sales: a thin bar and the whole-number percent (the sheet's CONT). */
function ShareBar({ share, us }: { share: number; us?: boolean }) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span className={`block h-full rounded-full ${us ? "bg-[#1EA0DA]" : "bg-slate-400"}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
      </span>
      <span className="w-9 text-right">{Math.round(share * 100)}%</span>
    </span>
  );
}

/** The export pivot "Sum of Item Total" by CHANNEL × WEEK, with Grand Total and CONT (share). */
function ChannelPivot({ r }: { r: Ranking }) {
  // Weeks shown: every week of a past month; up to the current week this month.
  const lastWeek = Math.min(4, Math.ceil(Number(r.asOf.slice(8)) / 7));
  const weeks = (["W1", "W2", "W3", "W4"] as const).slice(0, lastWeek);
  const weekTotal = (w: (typeof weeks)[number]) => r.pivot.reduce((a, p) => a + p.weeks[w], 0);
  return (
    <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${TH} text-left`}>Channel</th>
            {weeks.map((w) => <th key={w} className={`${TH} text-right`}>{w}</th>)}
            <th className={`${TH} text-right`}>Total</th>
            <th className={`${TH} text-right`}>Share (CONT)</th>
          </tr>
        </thead>
        <tbody>
          {r.pivot.map((p) => {
            const us = p.channel === "B2B";
            return (
              <tr key={p.channel} className={us ? "bg-[#F0F9FF]" : "hover:bg-slate-50/70"}>
                <td className={`${TD} font-medium text-slate-900`}>
                  <span className="inline-flex items-center gap-2">
                    {p.channel}
                    {us && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">Your team</span>}
                  </span>
                </td>
                {weeks.map((w) => <td key={w} className={`${TD} text-right ${p.weeks[w] ? "text-slate-700" : "text-slate-400"}`}>{amount(p.weeks[w])}</td>)}
                <td className={`${TD} text-right font-semibold text-slate-900`}>{amount(p.total)}</td>
                <td className={`${TD} text-right text-slate-700`}><ShareBar share={r.companyTotal ? p.total / r.companyTotal : 0} us={us} /></td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td className={FOOT}>Grand Total</td>
            {weeks.map((w) => <td key={w} className={`${FOOT} text-right`}>{amount(weekTotal(w))}</td>)}
            <td className={`${FOOT} text-right`}>{amount(r.companyTotal)}</td>
            <td className={`${FOOT} text-right`}>100%</td>
          </tr>
        </tfoot>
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

          {/* 60 / 40 on wide screens, stacked below that */}
          <div className="grid gap-6 xl:grid-cols-5">
            <section className="min-w-0 xl:col-span-3">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">All departments</h3>
              <ChannelPivot r={r} />
            </section>
            <div className="min-w-0 xl:col-span-2">
              <DayRanking days={r.days} asOf={r.asOf} />
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
