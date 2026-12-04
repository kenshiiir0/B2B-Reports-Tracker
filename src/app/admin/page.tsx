import Link from "next/link";
import { MonthPicker } from "@/components/month-picker";
import { SyncButton } from "@/components/sync-button";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { AUTO_SYNC_AFTER_MINUTES, NEW_BRANDS } from "@/lib/config";
import { dateTime, num, peso, pct } from "@/lib/format";
import { activeReps, getMonthlyMetrics, grandTotal, type RepMetrics } from "@/lib/metrics";
import { monthRange, nowInManila, parsePeriod, periodLabel, WEEKS, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { lastSuccessfulSync } from "@/lib/sync";
import { zohoConfigured } from "@/lib/zoho";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  await requireRole("admin");
  const { year, month } = parsePeriod((await searchParams).ym);
  const reps = await activeReps();
  const metrics = await getMonthlyMetrics(year, month, reps.map((r) => r.id));
  const rows = reps.map((r) => ({ rep: r, m: metrics.get(r.id)! }));
  const total = grandTotal(rows.map((r) => r.m));

  const last = await lastSuccessfulSync();
  const now = nowInManila();
  const cur = monthRange(now.year, now.month);
  const stale = !last || Date.now() - last.syncedAt.getTime() > AUTO_SYNC_AFTER_MINUTES * 60_000;

  return (
    <div className="space-y-6">
      <PageTitle title="Master Team Dashboard" subtitle={periodLabel(year, month)} action={<MonthPicker value={ymString(year, month)} />} />

      <Card>
        <CardHeader title="Zoho Books" description={zohoConfigured() ? "B2B invoices only · Void/Draft and packaging lines excluded" : "Zoho credentials not set in .env.local — sync is disabled"} />
        <div className="p-5">
          <SyncButton
            lastSynced={last ? dateTime(last.syncedAt) : null}
            defaultStart={cur.start}
            defaultEnd={cur.end}
            autoSync={zohoConfigured() && stale}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="TST — Values, TLB, Billing Efficiency, Effective Calls" description="All reps side by side. Click a name for their full view." />
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Rep</th><th className="num">Target</th><th className="num">1.1 Target</th><th className="num">CMT</th>
                <th className="num">Achieved</th><th className="num">BTD</th><th className="num">% Ach.</th>
                <th className="num">TLB</th><th className="num">Billing Eff.</th><th className="num">Eff. Calls</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ rep, m }) => <TstRow key={rep.id} name={rep.shortName} href={`/admin/reps/${rep.id}?ym=${ymString(year, month)}`} m={m} />)}
              <TstRow name="Grand Total" m={total} total />
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Values by week" />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Rep</th>{WEEKS.map((w) => <th key={w} className="num">{w} CMT</th>)}{WEEKS.map((w) => <th key={w + "a"} className="num">{w} Actual</th>)}<th className="num">Total</th></tr></thead>
            <tbody>
              {[...rows.map((r) => ({ name: r.rep.shortName, m: r.m, t: false })), { name: "Grand Total", m: total, t: true }].map(({ name, m, t }) => (
                <tr key={name} className={t ? "total" : ""}>
                  <td>{name}</td>
                  {WEEKS.map((w) => <td key={w} className="num text-slate-500">{peso(m.cmt[w])}</td>)}
                  {WEEKS.map((w) => <td key={w + "a"} className="num">{peso(m.values[w])}</td>)}
                  <td className="num font-semibold">{peso(m.values.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="New Brands" description="Value billed this month vs target (per rep)" />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Rep</th>{NEW_BRANDS.map((b) => <th key={b} className="num">{b}</th>)}</tr></thead>
            <tbody>
              {[...rows.map((r) => ({ name: r.rep.shortName, m: r.m, t: false })), { name: "Grand Total", m: total, t: true }].map(({ name, m, t }) => (
                <tr key={name} className={t ? "total" : ""}>
                  <td>{name}</td>
                  {NEW_BRANDS.map((b) => {
                    const a = m.newBrands[b]?.total ?? 0;
                    const tg = m.target.newBrands[b] ?? 0;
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

function TstRow({ name, m, href, total }: { name: string; m: RepMetrics; href?: string; total?: boolean }) {
  const fr = (a: number, t: number) => <>{num(a)}<span className="text-slate-400"> / {num(t)}</span></>;
  return (
    <tr className={total ? "total" : ""}>
      <td>{href ? <Link href={href} className="font-medium text-brand hover:underline">{name}</Link> : name}</td>
      <td className="num">{peso(m.target.values)}</td>
      <td className="num">{peso(m.target.stretch)}</td>
      <td className="num">{peso(m.cmt.total)}</td>
      <td className="num font-semibold">{peso(m.values.total)}</td>
      <td className="num">{peso(Math.max(0, m.target.values - m.values.total))}</td>
      <td className="num">{pct(m.values.total, m.target.values)}</td>
      <td className="num">{fr(m.tlb.total, m.target.tlb)}</td>
      <td className="num">{fr(m.billing.total, m.target.billing)}</td>
      <td className="num">{fr(m.calls.total, m.target.calls)}</td>
    </tr>
  );
}
