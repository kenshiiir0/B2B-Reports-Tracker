import { MonthPicker } from "@/components/month-picker";
import { CompanyRanking } from "@/components/company-ranking";
import { EmployeeView } from "@/components/employee-view";
import { RepFilter } from "@/components/rep-filter";
import { SyncButton } from "@/components/sync-button";
import { PageTitle } from "@/components/ui";
import { CountTst, RevenueTst } from "@/components/tst";
import { StatGrid, StatTile } from "@/components/stat";
import { dateTime, num, peso } from "@/lib/format";
import { getMonthlyMetrics, grandTotal } from "@/lib/metrics";
import { monthPace, parsePeriod, workingDaysLeft, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";
import { getCompanyRanking } from "@/lib/ranking";
import { getRepDays } from "@/lib/rep-days";
import { lastSuccessfulSync } from "@/lib/sync";
import { cached } from "@/lib/cache";
import { zohoConfigured } from "@/lib/zoho";

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const cachedLastSync = cached("last-sync-v1", lastSuccessfulSync);

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string }> }) {
  const user = await requirePage("admin.overview");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  // ?rep=<id>: the employee switcher shows one person's performance instead of the whole team
  const repId = Number(sp.rep) || null;
  // Company ranking: admins and super admins only, even if someone else is given this page.
  const seesRanking = !repId && (user.role === "admin" || user.role === "superadmin");
  // one batched request for every tracker + one for the sync status (+ the ranking or the employee's days), all at once
  const [{ reps, metrics }, last, ranking, days] = await Promise.all([
    getMonthlyMetrics(year, month), cachedLastSync(), seesRanking ? getCompanyRanking(year, month) : null,
    repId ? getRepDays(year, month, repId) : null,
  ]);
  const ym = ymString(year, month);
  const rep = repId ? reps.find((r) => r.id === repId) : undefined;
  const rows = reps.map((r) => ({ id: r.id, name: r.shortName, m: metrics.get(r.id)! }));
  const daysLeft = workingDaysLeft(year, month);
  const pace = monthPace(year, month);
  const total = grandTotal(rows.map((r) => r.m));


  return (
    <div className="space-y-6">
      <PageTitle
        title={rep ? `${rep.shortName}: performance` : "Overview"}
        eyebrow={rep ? "Admin · employee view" : "Admin"}
        period={{ year, month }}
        subtitle={rep ? `${rep.fullName}. Pick "Whole team" to go back to the team view.` : "The whole B2B team this month: each tile opens that tracker. Pick a name to see one employee."}
        action={
        <div className="flex items-start gap-2">
          <RepFilter reps={reps} value={rep ? String(rep.id) : ""} allLabel="Whole team" />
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

      {rep ? (
        <EmployeeView rep={rep} m={metrics.get(rep.id)!} team={rows.map((r) => r.m)} days={days ?? []} year={year} month={month} />
      ) : <>
      <StatGrid>
        <StatTile label="Revenue" icon="revenue" actual={total.values.total} target={total.target.values} fmt={peso} pace={pace} href={user.access.has("team.values") ? `/team/values?ym=${ym}` : undefined} />
        <StatTile label="TLB" icon="tlb" actual={total.tlb.total} target={total.target.tlb} fmt={num} pace={pace} href={user.access.has("team.tlb") ? `/team/tlb?ym=${ym}` : undefined} />
        <StatTile label="Billing Efficiency" icon="billing" actual={total.billing.total} target={total.target.billing} fmt={num} pace={pace} href={user.access.has("team.billing") ? `/team/billing?ym=${ym}` : undefined} />
        <StatTile label="Effective Calls" icon="calls" actual={total.calls.total} target={total.target.calls} fmt={num} pace={pace} href={user.access.has("team.calls") ? `/team/calls?ym=${ym}` : undefined} />
      </StatGrid>

      {ranking && <CompanyRanking r={ranking} />}


      <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
        <div>
          <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase">Same layout as the sheet</p>
          <h2 className="text-xl font-bold text-slate-900">{MON[month - 1]}_TST</h2>
        </div>
        <p className="text-sm text-slate-500">Pick a name at the top to see one employee.</p>
      </div>
      <RevenueTst rows={rows} total={total} />
      <CountTst title="TLB" tone="tlb" rows={rows} total={total} pick={(m) => m.tlb} target={(m) => m.target.tlb} />
      <CountTst title="BILLING EFFICIENCY" tone="billing" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.billing} target={(m) => m.target.billing} />
      <CountTst title="EFFECTIVE CALLS" tone="calls" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.calls} target={(m) => m.target.calls} />
      </>}
    </div>
  );
}
