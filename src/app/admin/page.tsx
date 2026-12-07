import Link from "next/link";
import { MonthPicker } from "@/components/month-picker";
import { SyncButton } from "@/components/sync-button";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { AUTO_SYNC_AFTER_MINUTES } from "@/lib/config";
import { dateTime, num, peso, pct } from "@/lib/format";
import { getMonthlyMetrics, grandTotal, type RepMetrics } from "@/lib/metrics";
import { monthRange, nowInManila, parsePeriod, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { lastSuccessfulSync } from "@/lib/sync";
import { cached } from "@/lib/cache";
import { zohoConfigured } from "@/lib/zoho";

const cachedLastSync = cached("last-sync-v1", lastSuccessfulSync);

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  await requireRole("admin");
  const { year, month } = parsePeriod((await searchParams).ym);
  // one batched request for every tracker + one for the sync status, both at once
  const [{ reps, metrics }, last] = await Promise.all([getMonthlyMetrics(year, month), cachedLastSync()]);
  const rows = reps.map((r) => ({ rep: r, m: metrics.get(r.id)! }));
  const total = grandTotal(rows.map((r) => r.m));

  const now = nowInManila();
  const cur = monthRange(now.year, now.month);
  const stale = !last || Date.now() - new Date(last.syncedAt).getTime() > AUTO_SYNC_AFTER_MINUTES * 60_000;

  return (
    <div className="space-y-6">
      <PageTitle title="Overview" period={{ year, month }} action={
        <div className="flex items-center gap-2">
          {/* plain link: the route returns the file as a download */}
          <a
            href={`/api/export/tst?ym=${ymString(year, month)}`}
            className="inline-flex items-center gap-2 rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-brand-foreground hover:bg-teal-800"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Export to Excel
          </a>
          <MonthPicker value={ymString(year, month)} />
        </div>
      } />

      <Card>
        <CardHeader title="Zoho Books" description={zohoConfigured() ? "B2B invoices only · Void/Draft excluded · packaging and ₱0 lines included" : "Zoho credentials not set in .env.local — sync is disabled"} />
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
        <CardHeader title="TST — all four trackers side by side" description="Click a name for that rep's full view. Export to Excel downloads this month in the TST sheet layout, with a New Brands sheet." />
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
