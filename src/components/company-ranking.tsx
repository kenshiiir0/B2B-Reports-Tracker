import type { ReactNode } from "react";
import { Card, CardHeader, ReportScroll } from "@/components/ui";
import { KEEP_CHANNEL } from "@/lib/config";
import { peso, percent } from "@/lib/format";
import { dayLabel, ordinal } from "@/lib/rank-format";
import type { CompanyRanking as Ranking } from "@/lib/ranking";
import { DayRanking } from "./company-ranking-days";

function Stat({ label, children, sub }: { label: string; children: ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 bg-white px-4 py-4">
      <dt className="text-xs font-semibold text-slate-600">{label}</dt>
      <dd className="mt-1 text-lg font-bold tracking-tight break-words text-ink tabular-nums sm:text-xl">{children}</dd>
      {sub && <dd className="mt-1 text-xs text-slate-600">{sub}</dd>}
    </div>
  );
}

const amount = (value: number) => value ? Math.round(value).toLocaleString("en-PH") : "—";

function ChannelPivot({ r }: { r: Ranking }) {
  const lastWeek = Math.min(4, Math.ceil(Number(r.asOf.slice(8)) / 7));
  const weeks = (["W1", "W2", "W3", "W4"] as const).slice(0, lastWeek);
  // only the highest department in Total is highlighted (when it sold something)
  const totalTop = Math.max(0, ...r.pivot.map((row) => row.total));
  const LEAD = "bg-green-100 font-bold text-green-800";

  return (
    <ReportScroll label="Weekly sales by department" className="rounded-xl border border-line">
      <table className="data min-w-[30rem]">
        <thead>
          <tr>
            <th scope="col">Department</th>
            {weeks.map((week) => <th key={week} scope="col" className="num">{week}</th>)}
            <th scope="col" className="num">Total</th>
            <th scope="col" className="num">Share</th>
          </tr>
        </thead>
        <tbody>
          {r.pivot.map((row) => {
            const share = r.companyTotal ? row.total / r.companyTotal : 0;
            return (
              <tr key={row.channel} className={row.channel === KEEP_CHANNEL ? "bg-brand-soft/70 font-semibold" : undefined}>
                <td className="font-semibold">{row.channel}</td>
                {weeks.map((week) => <td key={week} className="num">{amount(row.weeks[week])}</td>)}
                <td className={`num font-semibold ${totalTop > 0 && row.total === totalTop ? LEAD : ""}`} title={totalTop > 0 && row.total === totalTop ? "Highest this month" : undefined}>{amount(row.total)}</td>
                <td className="num">{Math.round(share * 100)}%</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="total">
            <td>Grand total</td>
            {weeks.map((week) => (
              <td key={week} className="num">{amount(r.pivot.reduce((sum, row) => sum + row.weeks[week], 0))}</td>
            ))}
            <td className="num">{amount(r.companyTotal)}</td>
            <td className="num">100%</td>
          </tr>
        </tfoot>
      </table>
    </ReportScroll>
  );
}

export function CompanyRanking({ r }: { r: Ranking }) {
  return (
    <Card id="company-ranking">
      <CardHeader title="Company ranking" description="Sales by department from Zoho Books, net of VAT. HOS and TeleSales are grouped under HOSP." />
      {!r.complete ? (
        <div className="p-5 sm:px-6">
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {r.pending
              ? `${r.pending.toLocaleString("en-PH")} invoices still need to sync before the ranking is ready.`
              : "The ranking will be available after all departments have synced for this month."}
          </p>
        </div>
      ) : !r.order.length ? (
        <p className="px-5 py-6 text-sm text-slate-600">No company sales synced for this month yet.</p>
      ) : (
        <div className="space-y-6 px-4 py-5 sm:px-6">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
            <Stat label="B2B rank" sub={`Through ${dayLabel(r.asOf)}`}>
              {r.rank ? ordinal(r.rank) : "—"} <span className="text-sm font-medium text-slate-600">of {r.order.length}</span>
            </Stat>
            <Stat label="B2B sales">{peso(r.b2b)}</Stat>
            <Stat label="Share of company">{r.companyTotal ? percent(r.b2b / r.companyTotal) : "0.00%"}</Stat>
            <Stat label="Company total">{peso(r.companyTotal)}</Stat>
          </dl>

          <section aria-label="Sales by department">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">Weekly sales by department (₱)</h3>
              <p className="inline-flex items-center gap-2 rounded-md bg-green-100 px-3 py-1.5 text-sm font-bold text-green-800 ring-1 ring-green-300">
                <span className="inline-block size-3.5 rounded-sm bg-green-500" aria-hidden="true" />
                Green = Highest sales
              </p>
            </div>
            <ChannelPivot r={r} />
          </section>

          <DayRanking key={r.asOf.slice(0, 7)} days={r.days} asOf={r.asOf} channels={r.order} />
        </div>
      )}
    </Card>
  );
}
