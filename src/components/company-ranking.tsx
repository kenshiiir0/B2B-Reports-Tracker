import type { ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui";
import { peso, percent } from "@/lib/format";
import type { CompanyRanking as Ranking } from "@/lib/ranking";

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" });

function RankPill({ rank, of }: { rank: number | null; of?: number }) {
  if (!rank) return <span className="text-slate-400">—</span>;
  const tone = rank === 1 ? "bg-green-100 text-green-800" : rank <= 3 ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-800";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {ordinal(rank)}{of ? <span className="ml-1 font-normal opacity-70">of {of}</span> : null}
    </span>
  );
}

// Both tables share these, so their headers and rows line up across the card.
const TABLE = "w-full table-fixed text-sm";
const HEAD = "h-9 bg-slate-50 text-xs font-medium text-slate-500";
const ROW = "h-10 border-t border-slate-100";
const CELL = "px-3 align-middle";

function Stat({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{children}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/** Admin Overview: B2B's place among all Zoho departments. Other departments show their place only, no amounts. */
export function CompanyRanking({ r }: { r: Ranking }) {
  return (
    <Card>
      <CardHeader
        title="Company ranking"
        description="All departments in Zoho Books, ranked by sales net of VAT (voids excluded). Other departments are read only for this ranking: their amounts are not shown."
      />
      {!r.order.length ? (
        <p className="px-5 py-6 text-sm text-slate-500">No company sales synced for this month yet.</p>
      ) : (
        <div className="space-y-5 px-5 py-5">
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 sm:grid-cols-4">
            <Stat label="B2B rank" sub={`up to ${dayLabel(r.asOf)}`}>
              {r.rank ? ordinal(r.rank) : "—"} <span className="text-base font-medium text-slate-500">of {r.order.length}</span>
            </Stat>
            <Stat label="B2B sales">{peso(r.b2b)}</Stat>
            <Stat label="Share of company">{r.companyTotal ? percent(r.b2b / r.companyTotal) : "0.00%"}</Stat>
            <Stat label="Company total">{peso(r.companyTotal)}</Stat>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-700">Department order, month to date</h3>
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className={TABLE}>
                  <colgroup><col className="w-20" /><col /><col className="w-36" /></colgroup>
                  <thead>
                    <tr className={HEAD}>
                      <th className={`${CELL} text-left font-medium`}>Rank</th>
                      <th className={`${CELL} text-left font-medium`}>Department</th>
                      <th className={`${CELL} text-right font-medium`}>Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.order.map((c, i) => {
                      const us = c === "B2B";
                      return (
                        <tr key={c} className={`${ROW} ${us ? "bg-teal-50 font-semibold text-teal-900" : "text-slate-700"}`}>
                          <td className={`${CELL} text-slate-400 tabular-nums`}>{ordinal(i + 1)}</td>
                          <td className={CELL}>{c}</td>
                          <td className={`${CELL} text-right tabular-nums`}>{us ? peso(r.b2b) : <span className="text-slate-300" title="Other departments' amounts are not shown">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-700">B2B ranking per day</h3>
              <div className="max-h-[25rem] overflow-auto rounded-lg border border-slate-200">
                <table className={TABLE}>
                  <colgroup><col /><col className="w-32" /><col className="w-28" /><col className="w-28" /></colgroup>
                  <thead className="sticky top-0">
                    <tr className={HEAD}>
                      <th className={`${CELL} text-left font-medium`}>Day</th>
                      <th className={`${CELL} text-right font-medium`}>B2B sales</th>
                      <th className={`${CELL} text-center font-medium`}>That day</th>
                      <th className={`${CELL} text-center font-medium`}>Month to date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.days.map((d) => (
                      <tr key={d.date} className={ROW}>
                        <td className={`${CELL} whitespace-nowrap text-slate-700`}>{dayLabel(d.date)}</td>
                        <td className={`${CELL} text-right tabular-nums`}>{d.b2b ? peso(d.b2b) : <span className="text-slate-400">₱0</span>}</td>
                        <td className={`${CELL} text-center`}><RankPill rank={d.rank} of={d.of} /></td>
                        <td className={`${CELL} text-center`}><RankPill rank={d.mtdRank} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </Card>
  );
}
