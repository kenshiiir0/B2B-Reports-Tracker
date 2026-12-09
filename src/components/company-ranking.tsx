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
        <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="space-y-4">
            <div>
              <p className="text-sm text-slate-500">B2B this month, up to {dayLabel(r.asOf)}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {r.rank ? ordinal(r.rank) : "—"} <span className="text-lg font-medium text-slate-500">of {r.order.length}</span>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {peso(r.b2b)} · {r.companyTotal ? percent(r.b2b / r.companyTotal) : "0.00%"} of company sales ({peso(r.companyTotal)})
              </p>
            </div>
            <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {r.order.map((c, i) => (
                <li key={c} className={`flex items-center gap-3 px-3 py-2 text-sm ${c === "B2B" ? "bg-teal-50 font-semibold text-teal-900" : "text-slate-700"}`}>
                  <span className="w-8 text-slate-400 tabular-nums">{ordinal(i + 1)}</span>
                  <span>{c}</span>
                  {c === "B2B" && <span className="ml-auto tabular-nums">{peso(r.b2b)}</span>}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">B2B ranking per day</p>
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Day</th>
                    <th className="px-3 py-2 text-right font-medium">B2B sales</th>
                    <th className="px-3 py-2 text-center font-medium">Rank that day</th>
                    <th className="px-3 py-2 text-center font-medium">Month to date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {r.days.map((d) => (
                    <tr key={d.date}>
                      <td className="px-3 py-1.5 whitespace-nowrap text-slate-700">{dayLabel(d.date)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{d.b2b ? peso(d.b2b) : <span className="text-slate-400">₱0</span>}</td>
                      <td className="px-3 py-1.5 text-center"><RankPill rank={d.rank} of={d.of} /></td>
                      <td className="px-3 py-1.5 text-center"><RankPill rank={d.mtdRank} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
