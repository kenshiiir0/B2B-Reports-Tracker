import { saveCommitments } from "@/app/actions";
import type { RepMetrics, Weekly } from "@/lib/metrics";
import { num, peso, pct } from "@/lib/format";
import { WEEKS } from "@/lib/period";
import { ConfirmForm } from "./confirm";
import { StatGrid, StatTile } from "./stat";
import { Button, Card, CardHeader, Input } from "./ui";

export type TrackerLinks = { values: string; tlb: string; billing: string; calls: string };

/** Four KPI tiles with the on-pace check. With `links`, each tile opens that tracker's page. */
export function KpiCards({ m, links, pace }: { m: RepMetrics; links?: TrackerLinks; pace?: number }) {
  return (
    <StatGrid>
      <StatTile label="Revenue" icon="revenue" actual={m.values.total} target={m.target.values} fmt={peso} pace={pace} href={links?.values} sub={`110% target: ${peso(m.target.stretch)}`} />
      <StatTile label="TLB" icon="tlb" actual={m.tlb.total} target={m.target.tlb} fmt={num} pace={pace} href={links?.tlb} sub="distinct items billed" />
      <StatTile label="Billing Efficiency" icon="billing" actual={m.billing.total} target={m.target.billing} fmt={num} pace={pace} href={links?.billing} sub="distinct customers billed" />
      <StatTile label="Effective Calls" icon="calls" actual={m.calls.total} target={m.target.calls} fmt={num} pace={pace} href={links?.calls} sub="distinct customers called" />
    </StatGrid>
  );
}

/** Values tracker: CMT vs actual per week, BTD and achievement. */
export function ValuesTable({ m, editable, year, month, stats = true }: { m: RepMetrics; editable?: boolean; year: number; month: number; stats?: boolean }) {
  const btd = Math.max(0, m.target.values - m.values.total);
  return (
    <Card>
      <CardHeader title="Revenue vs commitments" description="Sum of billed line totals (net of VAT, voids excluded)" />
      <div className={stats ? "grid gap-6 p-5 lg:grid-cols-[1fr_260px]" : "p-5"}>
        <ConfirmForm action={saveCommitments} showChanges title="Save your commitments?"
          message="These are the weekly commitments (CMT) you changed. Admins see them on the trackers." confirmLabel="Yes, save" success="Commitments saved.">
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <table className="data">
            <thead>
              <tr><th>Week</th><th className="num">Commitment (CMT)</th><th className="num">Actual</th><th className="num">vs CMT</th></tr>
            </thead>
            <tbody>
              {WEEKS.map((w) => (
                <tr key={w}>
                  <td>{w}</td>
                  <td className="num">
                    {editable ? (
                      <Input name={w} data-label={`${w} commitment`} defaultValue={m.cmt[w] || ""} inputMode="decimal" className="ml-auto w-36 text-right" placeholder="0" />
                    ) : peso(m.cmt[w])}
                  </td>
                  <td className="num">{peso(m.values[w])}</td>
                  <td className="num">{pct(m.values[w], m.cmt[w])}</td>
                </tr>
              ))}
              <tr className="total">
                <td>Total</td><td className="num">{peso(m.cmt.total)}</td><td className="num">{peso(m.values.total)}</td>
                <td className="num">{pct(m.values.total, m.cmt.total)}</td>
              </tr>
            </tbody>
          </table>
          {editable && <div className="mt-3 text-right"><Button variant="outline">Save commitments</Button></div>}
        </ConfirmForm>
        {stats && <dl className="space-y-3 text-sm">
          <Stat label="Monthly target (100%)" value={peso(m.target.values)} />
          <Stat label="110% target" value={peso(m.target.stretch)} />
          <Stat label="Achieved" value={peso(m.values.total)} />
          <Stat label="Balance to do (BTD)" value={peso(btd)} strong />
          <Stat label="% achievement" value={pct(m.values.total, m.target.values)} strong />
          <Stat label="% of 110% target" value={pct(m.values.total, m.target.stretch)} />
        </dl>}
      </div>
    </Card>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between border-b border-slate-100 pb-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>{value}</dd>
    </div>
  );
}

export function WeeklyRow({ label, w, target, fmt = num }: { label: string; w: Weekly; target: number; fmt?: (n: number) => string }) {
  return (
    <tr>
      <td className="font-medium">{label}</td>
      {WEEKS.map((k) => <td key={k} className="num">{fmt(w[k])}</td>)}
      <td className="num font-semibold">{fmt(w.total)}</td>
      <td className="num">{fmt(target)}</td>
      <td className="num">{pct(w.total, target)}</td>
    </tr>
  );
}

/** One card with a weekly table; `rows` picks which trackers to show. */
export function ActivityTable({ m, rows = ["values", "tlb", "billing", "calls"], title = "All four trackers by week", description = "Weekly W1–W4. Billing month total = unique customers across the month." }: {
  m: RepMetrics; rows?: ("values" | "tlb" | "billing" | "calls")[]; title?: string; description?: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="overflow-x-auto">
        <table className="data">
          <thead>
            <tr><th>Tracker</th>{WEEKS.map((w) => <th key={w} className="num">{w}</th>)}<th className="num">Month</th><th className="num">Target</th><th className="num">%</th></tr>
          </thead>
          <tbody>
            {rows.includes("values") && <WeeklyRow label="Revenue" w={m.values} target={m.target.values} fmt={peso} />}
            {rows.includes("tlb") && <WeeklyRow label="TLB" w={m.tlb} target={m.target.tlb} />}
            {rows.includes("billing") && <WeeklyRow label="Billing Efficiency" w={m.billing} target={m.target.billing} />}
            {rows.includes("calls") && <WeeklyRow label="Effective Calls" w={m.calls} target={m.target.calls} />}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function NewBrandsTable({ m }: { m: RepMetrics }) {
  const brands = Object.keys(m.newBrands);
  return (
    <Card>
      <CardHeader title="New Brands" description="Value billed per focus brand" />
      <div className="overflow-x-auto">
        <table className="data">
          <thead>
            <tr><th>Brand</th>{WEEKS.map((w) => <th key={w} className="num">{w}</th>)}<th className="num">Month</th><th className="num">Target</th><th className="num">%</th></tr>
          </thead>
          <tbody>
            {brands.map((b) => (
              <WeeklyRow key={b} label={b} w={m.newBrands[b]} target={m.target.newBrands[b] ?? 0} fmt={peso} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
