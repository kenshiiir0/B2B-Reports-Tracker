import { MonthPicker } from "@/components/month-picker";
import { SyncButton } from "@/components/sync-button";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { AUTO_SYNC_AFTER_MINUTES } from "@/lib/config";
import { CountTst, RevenueTst } from "@/components/tst";
import { dateTime } from "@/lib/format";
import { getMonthlyMetrics, grandTotal } from "@/lib/metrics";
import { monthRange, nowInManila, parsePeriod, workingDaysLeft, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { lastSuccessfulSync } from "@/lib/sync";
import { cached } from "@/lib/cache";
import { zohoConfigured } from "@/lib/zoho";

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const cachedLastSync = cached("last-sync-v1", lastSuccessfulSync);

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  await requireRole("admin");
  const { year, month } = parsePeriod((await searchParams).ym);
  // one batched request for every tracker + one for the sync status, both at once
  const [{ reps, metrics }, last] = await Promise.all([getMonthlyMetrics(year, month), cachedLastSync()]);
  const ym = ymString(year, month);
  const rows = reps.map((r) => ({ id: r.id, name: r.shortName, href: `/admin/reps/${r.id}?ym=${ym}`, m: metrics.get(r.id)! }));
  const daysLeft = workingDaysLeft(year, month);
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

      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-slate-900">{MON[month - 1]}_TST</h2>
        <p className="text-sm text-slate-500">Same blocks, columns and rows as the {MON[month - 1]}_TST sheet. Click a name for that rep&apos;s full view.</p>
      </div>
      <RevenueTst rows={rows} total={total} />
      <CountTst title="TLB" tone="tlb" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.tlb} target={(m) => m.target.tlb} />
      <CountTst title="BILLING EFFICIENCY" tone="billing" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.billing} target={(m) => m.target.billing} />
      <CountTst title="EFFECTIVE CALLS" tone="calls" rows={rows} total={total} daysLeft={daysLeft} pick={(m) => m.calls} target={(m) => m.target.calls} />
    </div>
  );
}
