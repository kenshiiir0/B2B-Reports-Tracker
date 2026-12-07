import { RepName, TeamSummary, TeamTitle, loadTeam } from "@/components/team";
import { CountTst } from "@/components/tst";
import { Card, CardHeader } from "@/components/ui";
import { NEW_BRANDS } from "@/lib/config";
import { peso, pct } from "@/lib/format";
import { workingDaysLeft } from "@/lib/period";

export default async function TeamTlb({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams);
  const all = [...rows, { id: 0, name: "Grand Total", m: total, total: true as const }];
  return (
    <div className="space-y-6">
      <TeamTitle title="TLB & New Brands" year={year} month={month} />
      <TeamSummary label="TLB" icon="tlb" rows={rows} total={total} pick={(m) => m.tlb} target={(m) => m.target.tlb} year={year} month={month} />
      <CountTst
        title="TLB" tone="tlb" rows={rows} total={total} daysLeft={workingDaysLeft(year, month)}
        pick={(m) => m.tlb} target={(m) => m.target.tlb}
        note="Each week counts distinct items billed; TOTAL ACH counts an item once for the month. Packaging and ₱0 lines included, as in the sheet."
      />
      <Card>
        <CardHeader title="New Brands" description="Value billed this month vs target" />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Rep</th>{NEW_BRANDS.map((b) => <th key={b} className="num">{b}</th>)}</tr></thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.id} className={"total" in r ? "total" : ""}>
                  <td>{"total" in r ? r.name : <RepName row={r} />}</td>
                  {NEW_BRANDS.map((b) => {
                    const a = r.m.newBrands[b]?.total ?? 0;
                    const tg = r.m.target.newBrands[b] ?? 0;
                    return (
                      <td key={b} className="num">
                        {peso(a)}
                        <div className="text-xs font-normal text-slate-400">{pct(a, tg)} of {peso(tg)}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
