import { MonthPicker } from "@/components/month-picker";
import { CompanyRanking } from "@/components/company-ranking";
import { SyncButton } from "@/components/sync-button";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { YoyRevenue } from "@/components/yoy-revenue";
import { CountTst, RevenueTst } from "@/components/tst";
import { StatGrid, StatTile } from "@/components/stat";
import { dateTime, num, peso } from "@/lib/format";
import { getMonthlyMetrics, grandTotal } from "@/lib/metrics";
import { monthPace, parsePeriod, workingDaysLeft, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";
import { getCompanyRanking } from "@/lib/ranking";
import { getYoy } from "@/lib/yoy";
import { lastSuccessfulSync } from "@/lib/sync";
import { cached } from "@/lib/cache";
import { zohoConfigured } from "@/lib/zoho";

const cachedLastSync = cached("last-sync-v1", lastSuccessfulSync);

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requirePage("admin.overview");
  const { year, month } = parsePeriod((await searchParams).ym);
  // Company ranking: admins and super admins only, even if someone else is given this page.
  const seesRanking = user.role === "admin" || user.role === "superadmin";
  // one batched request for every tracker + one for the sync status (+ the ranking), all at once
  const [{ reps, metrics }, last, ranking, yoy] = await Promise.all([
    getMonthlyMetrics(year, month), cachedLastSync(), seesRanking ? getCompanyRanking(year, month) : null, getYoy(year),
  ]);
  const ym = ymString(year, month);
  const rows = reps.map((r) => ({ id: r.id, name: r.shortName, m: metrics.get(r.id)! }));
  const daysLeft = workingDaysLeft(year, month);
  const pace = monthPace(year, month);
  const total = grandTotal(rows.map((r) => r.m));


  return (
    <div className="space-y-6">
      <PageTitle
        title="Sales overview"
        eyebrow="Team performance"
        period={{ year, month }}
        action={
        <div className="flex flex-wrap items-start gap-2">
          <MonthPicker value={ym} />
          {user.access.has("zoho.sync") && zohoConfigured() && (
            <SyncButton
              lastSynced={last ? dateTime(last.syncedAt) : null}
              lastSyncedAt={last ? new Date(last.syncedAt).toISOString() : null}
              autoEnabled
            />
          )}
          {/* plain link: the route returns the file as a download */}
          {user.access.has("export.tst") && <a
            href={`/api/export/tst?ym=${ymString(year, month)}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:bg-brand-hover"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Export to Excel
          </a>}
        </div>
      } />

      <StatGrid>
        <StatTile label="Revenue" icon="revenue" actual={total.values.total} target={total.target.values} fmt={peso} pace={pace} href={user.access.has("team.values") ? `/team/values?ym=${ym}` : undefined} />
        <StatTile label="TLB" icon="tlb" actual={total.tlb.total} target={total.target.tlb} fmt={num} pace={pace} href={user.access.has("team.tlb") ? `/team/tlb?ym=${ym}` : undefined} />
        <StatTile label="Billing Efficiency" icon="billing" actual={total.billing.total} target={total.target.billing} fmt={num} pace={pace} href={user.access.has("team.billing") ? `/team/billing?ym=${ym}` : undefined} />
        <StatTile label="Effective Calls" icon="calls" actual={total.calls.total} target={total.target.calls} fmt={num} pace={pace} href={user.access.has("team.calls") ? `/team/calls?ym=${ym}` : undefined} />
      </StatGrid>

      <nav aria-label="Reports on this page" className="flex flex-wrap items-center gap-2">
        <a href="#revenue-trend" className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-brand-hover hover:bg-brand-soft">Revenue trend</a>
        {ranking && <a href="#company-ranking" className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-brand-hover hover:bg-brand-soft">Company ranking</a>}
        <a href="#weekly-performance" className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-brand-hover hover:bg-brand-soft">Weekly performance</a>
      </nav>

      <Card id="revenue-trend">
        <CardHeader
          title="Revenue trend"
          description={`Monthly B2B revenue, net of VAT, for ${year} and ${year - 1}. The current month compares the same days.`}
        />
        <YoyRevenue data={yoy} selectedMonth={month} />
      </Card>

      {ranking && <CompanyRanking r={ranking} />}

      <section id="weekly-performance" aria-labelledby="weekly-title" className="space-y-4">
        <h2 id="weekly-title" className="text-xl font-bold tracking-tight text-ink">Weekly performance</h2>
        <RevenueTst rows={rows} total={total} />
        <CountTst title="TLB" tone="tlb" rows={rows} total={total} pick={(m) => m.tlb} target={(m) => m.target.tlb} />
        <CountTst title="Billing efficiency" tone="billing" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.billing} target={(m) => m.target.billing} />
        <CountTst title="Effective calls" tone="calls" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.calls} target={(m) => m.target.calls} />
      </section>
    </div>
  );
}
