import { MonthPicker } from "@/components/month-picker";
import { CompanyRanking } from "@/components/company-ranking";
import { SyncButton } from "@/components/sync-button";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { YoyRevenue } from "@/components/yoy-revenue";
import { B2bBadge, CountTst, KpiSummaryTst, RevenueTst } from "@/components/tst";
import { PillTabs } from "@/components/tabs";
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

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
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
        title="Overview"
        eyebrow="Admin"
        period={{ year, month }}
        subtitle="The whole B2B team this month: each tile opens that tracker."
        action={
        <div className="flex items-start gap-2">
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
            className="inline-flex items-center gap-2 rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-brand-foreground hover:bg-teal-800"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Export to Excel
          </a>}
          <MonthPicker value={ymString(year, month)} />
        </div>
      } />

      <StatGrid>
        <StatTile label="Revenue" icon="revenue" actual={total.values.total} target={total.target.values} fmt={peso} pace={pace} href={user.access.has("team.values") ? `/team/values?ym=${ym}` : undefined} />
        <StatTile label="TLB" icon="tlb" actual={total.tlb.total} target={total.target.tlb} fmt={num} pace={pace} href={user.access.has("team.tlb") ? `/team/tlb?ym=${ym}` : undefined} />
        <StatTile label="Billing Efficiency" icon="billing" actual={total.billing.total} target={total.target.billing} fmt={num} pace={pace} href={user.access.has("team.billing") ? `/team/billing?ym=${ym}` : undefined} />
        <StatTile label="Effective Calls" icon="calls" actual={total.calls.total} target={total.target.calls} fmt={num} pace={pace} href={user.access.has("team.calls") ? `/team/calls?ym=${ym}` : undefined} />
      </StatGrid>

      <Card>
        <CardHeader
          title={`Revenue: ${year} vs ${year - 1}`}
          description="What the whole B2B team achieved each month (every B2B invoice, net of VAT), against the same month last year. The running month compares the same days."
        />
        <YoyRevenue data={yoy} selectedMonth={month} />
      </Card>

      {ranking && <CompanyRanking r={ranking} />}


      <Card className="overflow-hidden">
        <CardHeader
          title={
            <span className="inline-flex flex-wrap items-center gap-2">
              Team Performance
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium text-slate-600">{MON[month - 1]}_TST</span>
              <B2bBadge />
            </span>
          }
          description="Each rep's weekly numbers against target, as on the tracker sheet. Green = target reached or on pace for today; red = behind pace."
        />
        <PillTabs
          aside={user.access.has("admin.team") ? <p className="text-xs text-slate-500">Open Team in the sidebar for one employee.</p> : undefined}
          tabs={[
            { key: "revenue", label: "Revenue", content: <RevenueTst embedded rows={rows} total={total} pace={pace} /> },
            {
              key: "tlb", label: "TLB",
              content: <CountTst embedded title="TLB" rows={rows} total={total} pace={pace} pick={(m) => m.tlb} target={(m) => m.target.tlb}
                note="Each week counts distinct items billed; Total ACH counts an item once for the month." />,
            },
            {
              key: "billing", label: "Billing Efficiency",
              content: <CountTst embedded title="Billing Efficiency" rows={rows} total={total} pace={pace} daysLeft={daysLeft} pick={(m) => m.billing} target={(m) => m.target.billing}
                note="Each week counts distinct customers billed; Total ACH counts a customer once for the month." />,
            },
            {
              key: "calls", label: "Effective Calls",
              content: <CountTst embedded title="Effective Calls" rows={rows} total={total} pace={pace} daysLeft={daysLeft} pick={(m) => m.calls} target={(m) => m.target.calls}
                note="Distinct customers called per week; Total ACH counts a customer once for the month." />,
            },
            { key: "all", label: "All KPIs", content: <KpiSummaryTst rows={rows} total={total} pace={pace} /> },
          ]}
        />
      </Card>
    </div>
  );
}
