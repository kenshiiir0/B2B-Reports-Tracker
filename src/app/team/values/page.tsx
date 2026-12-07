import { RepName, TeamTitle, loadTeam } from "@/components/team";
import { Card, CardHeader, Progress } from "@/components/ui";
import { peso, pct } from "@/lib/format";
import { WEEKS } from "@/lib/period";

export default async function TeamValues({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams);
  const all = [...rows, { id: 0, name: "Grand Total", m: total, total: true as const }];
  return (
    <div className="space-y-6">
      <TeamTitle title="Values" year={year} month={month} />
      <Card>
        <CardHeader title="Target vs achieved" description="Sum of billed line totals (net of VAT, voids excluded)" />
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr><th>Rep</th><th className="num">Target</th><th className="num">1.1 Target</th><th className="num">CMT</th><th className="num">Achieved</th><th className="num">BTD</th><th className="num">% Ach.</th><th className="w-40">Progress</th></tr>
            </thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.id} className={"total" in r ? "total" : ""}>
                  <td>{"total" in r ? r.name : <RepName row={r} />}</td>
                  <td className="num">{peso(r.m.target.values)}</td>
                  <td className="num">{peso(r.m.target.stretch)}</td>
                  <td className="num">{peso(r.m.cmt.total)}</td>
                  <td className="num font-semibold">{peso(r.m.values.total)}</td>
                  <td className="num">{peso(Math.max(0, r.m.target.values - r.m.values.total))}</td>
                  <td className="num">{pct(r.m.values.total, r.m.target.values)}</td>
                  <td><Progress actual={r.m.values.total} target={r.m.target.values} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <CardHeader title="By week: commitment (CMT) vs actual" />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Rep</th>{WEEKS.map((w) => <th key={w} className="num">{w} CMT</th>)}{WEEKS.map((w) => <th key={w + "a"} className="num">{w} Actual</th>)}<th className="num">Total</th></tr></thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.id} className={"total" in r ? "total" : ""}>
                  <td>{"total" in r ? r.name : <RepName row={r} />}</td>
                  {WEEKS.map((w) => <td key={w} className="num text-slate-500">{peso(r.m.cmt[w])}</td>)}
                  {WEEKS.map((w) => <td key={w + "a"} className="num">{peso(r.m.values[w])}</td>)}
                  <td className="num font-semibold">{peso(r.m.values.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
