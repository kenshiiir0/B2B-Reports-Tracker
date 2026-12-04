import { copyTargetsFromPreviousMonth, saveTargets } from "@/app/actions";
import { MonthPicker } from "@/components/month-picker";
import { Button, Card, CardHeader, Input, PageTitle } from "@/components/ui";
import { NEW_BRANDS } from "@/lib/config";
import { num, peso, pct } from "@/lib/format";
import { activeReps, getMonthlyMetrics, grandTotal } from "@/lib/metrics";
import { parsePeriod, periodLabel, quarterOf, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  await requireRole("hr", "admin");
  const { year, month } = parsePeriod((await searchParams).ym);
  const q = quarterOf(month);
  const qMonths = [3 * q - 2, 3 * q - 1, 3 * q];

  const reps = await activeReps();
  const ids = reps.map((r) => r.id);
  const [metrics, ...quarter] = await Promise.all([
    getMonthlyMetrics(year, month, ids),
    ...qMonths.map((m) => getMonthlyMetrics(year, m, ids)),
  ]);

  return (
    <div className="space-y-6">
      <PageTitle
        title="Target management"
        subtitle={`${periodLabel(year, month)} · Q${q} ${year}`}
        action={<MonthPicker value={ymString(year, month)} />}
      />

      <Card>
        <CardHeader
          title="Monthly targets"
          description="Edit and save. Quarterly targets are the sum of the three months."
          action={
            <form action={copyTargetsFromPreviousMonth}>
              <input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} />
              <Button variant="outline">Copy last month (where empty)</Button>
            </form>
          }
        />
        <form action={saveTargets}>
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Rep</th><th className="num">Values (₱)</th><th className="num">TLB</th><th className="num">Billing Eff.</th><th className="num">Calls</th>
                  {NEW_BRANDS.map((b) => <th key={b} className="num">{b} (₱)</th>)}
                </tr>
              </thead>
              <tbody>
                {reps.map((r) => {
                  const t = metrics.get(r.id)!.target;
                  const cell = (name: string, v: number, w = "w-28") => (
                    <td className="num"><Input name={`${name}_${r.id}`} defaultValue={v || ""} inputMode="decimal" className={`${w} text-right`} placeholder="0" /></td>
                  );
                  return (
                    <tr key={r.id}>
                      <td className="font-medium"><input type="hidden" name="userId" value={r.id} />{r.shortName}</td>
                      {cell("values", t.values, "w-36")}
                      {cell("tlb", t.tlb, "w-20")}
                      {cell("billing", t.billing, "w-20")}
                      {cell("calls", t.calls, "w-20")}
                      {NEW_BRANDS.map((b) => cell(`nb_${b}`, t.newBrands[b] ?? 0))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 p-4 text-right"><Button>Save targets</Button></div>
        </form>
      </Card>

      <Card>
        <CardHeader title={`Q${q} ${year} progress`} description="Read-only. Target vs actual summed across the quarter's months." />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Rep</th><th className="num">Values</th><th className="num">%</th><th className="num">TLB</th><th className="num">Billing Eff.*</th><th className="num">Calls</th></tr></thead>
            <tbody>
              {[...reps.map((r) => ({ name: r.shortName, m: grandTotal(quarter.map((qm) => qm.get(r.id)!)), t: false })),
                { name: "Grand Total", m: grandTotal(quarter.flatMap((qm) => [...qm.values()])), t: true }].map(({ name, m, t }) => (
                <tr key={name} className={t ? "total" : ""}>
                  <td>{name}</td>
                  <td className="num">{peso(m.values.total)} <span className="text-slate-400">/ {peso(m.target.values)}</span></td>
                  <td className="num">{pct(m.values.total, m.target.values)}</td>
                  <td className="num">{num(m.tlb.total)} <span className="text-slate-400">/ {num(m.target.tlb)}</span></td>
                  <td className="num">{num(m.billing.total)} <span className="text-slate-400">/ {num(m.target.billing)}</span></td>
                  <td className="num">{num(m.calls.total)} <span className="text-slate-400">/ {num(m.target.calls)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-slate-400">* Quarterly billing efficiency adds up each month&apos;s unique customers.</p>
        </div>
      </Card>
    </div>
  );
}
