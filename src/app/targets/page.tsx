import { copyTargetsFromPreviousMonth, saveTargets, saveTeamCommitments } from "@/app/actions";
import Link from "next/link";
import { ConfirmForm } from "@/components/confirm";
import { MonthPicker } from "@/components/month-picker";
import { TargetsGrid, type GridCol } from "@/components/targets-grid";
import { Card, CardHeader, PageTitle, ReportScroll } from "@/components/ui";
import { NEW_BRANDS } from "@/lib/config";
import { num, peso, pct } from "@/lib/format";
import { getMetrics, grandTotal } from "@/lib/metrics";
import { parsePeriod, periodLabel, quarterOf, WEEKS, ymString } from "@/lib/period";
import { requireTargetViewer } from "@/lib/rbac";

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { canEdit } = await requireTargetViewer();
  const { year, month } = parsePeriod((await searchParams).ym);
  const q = quarterOf(month);
  const qMonths = [3 * q - 2, 3 * q - 1, 3 * q];

  // the whole quarter in one batched request
  const { reps, byMonth } = await getMetrics(year, qMonths[0], qMonths[2]);
  const metrics = byMonth.get(month)!;
  const quarter = qMonths.map((m) => byMonth.get(m)!);

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Setup"
        title="Target management"
        period={{ year, month }}
        subtitle={`Quarter: Q${q} ${year}`}
        action={<MonthPicker value={ymString(year, month)} />}
      />

      <nav aria-label="Targets on this page" className="flex flex-wrap gap-2 text-sm font-semibold text-brand-hover">
        <a href="#monthly-targets" className="rounded-lg border border-line bg-white px-3 py-2 hover:bg-brand-soft">Monthly targets</a>
        <a href="#weekly-commitments" className="rounded-lg border border-line bg-white px-3 py-2 hover:bg-brand-soft">Weekly commitments</a>
        <a href="#quarterly-progress" className="rounded-lg border border-line bg-white px-3 py-2 hover:bg-brand-soft">Quarterly progress</a>
        <Link href={`/targets/history?ym=${ymString(year, month)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 hover:bg-brand-soft">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" /><path d="M3 3v5h5M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Edit history
        </Link>
      </nav>

      <Card id="monthly-targets">
        <CardHeader
          title="Monthly targets"
          description={canEdit
            ? "Edit and save. Quarterly targets are the sum of the three months."
            : "Read-only: only the target editor can change targets. Quarterly targets are the sum of the three months."}
          action={canEdit && (
            <ConfirmForm action={copyTargetsFromPreviousMonth}
              title={`Copy last month's targets into ${periodLabel(year, month)}?`}
              message="Only reps with no targets yet this month get last month's numbers. Targets already set are not changed."
              confirmLabel="Yes, copy" success={`Last month's targets copied into ${periodLabel(year, month)} where they were empty.`}>
              <input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} />
              <button type="submit" title="Fills only the reps with no targets this month. You confirm before anything is copied."
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" strokeLinecap="round" />
                </svg>
                Copy last month (where empty)
              </button>
            </ConfirmForm>
          )}
        />
        <ConfirmForm action={saveTargets} showChanges
          title={`Save targets for ${periodLabel(year, month)}?`}
          message="These are the numbers you changed. Every tracker, the Overview and the Excel export will use them."
          confirmLabel="Yes, save targets" success={`Targets for ${periodLabel(year, month)} saved.`}>
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <TargetsGrid canEdit={canEdit} brands={NEW_BRANDS}
            rows={reps.map((r) => {
              const t = metrics.get(r.id)!.target;
              return {
                id: r.id, shortName: r.shortName,
                values: { values: t.values, tlb: t.tlb, billing: t.billing, calls: t.calls, ...Object.fromEntries(NEW_BRANDS.map((b) => [`nb_${b}`, t.newBrands[b] ?? 0])) },
              };
            })} />
        </ConfirmForm>
      </Card>

      <Card id="weekly-commitments">
        <CardHeader
          title="Weekly commitments (CMT)"
          description={canEdit
            ? "Each rep's commitment per week (W1 = 1–7, W2 = 8–14, W3 = 15–21, W4 = 22–end). Shown read-only on the trackers."
            : "Read-only: only the target editor can change commitments."}
        />
        <ConfirmForm action={saveTeamCommitments} showChanges
          title={`Save commitments for ${periodLabel(year, month)}?`}
          message="These are the commitments you changed. The trackers, the Overview and the Excel export will use them."
          confirmLabel="Yes, save commitments" success={`Commitments for ${periodLabel(year, month)} saved.`}>
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <TargetsGrid canEdit={canEdit} noun="commitments" groupLabel="Commitment per week (₱)"
            columns={WEEKS.map((w): GridCol => ({ key: w, label: w, money: true, group: "core", width: "min-w-[9rem]" }))}
            rows={reps.map((r) => {
              const c = metrics.get(r.id)!.cmt;
              return { id: r.id, shortName: r.shortName, values: Object.fromEntries(WEEKS.map((w) => [w, c[w] ?? 0])) };
            })} />
        </ConfirmForm>
      </Card>

      <Card id="quarterly-progress">
        <CardHeader title={`Q${q} ${year} progress`} description="Targets and results across the three months of the quarter." />
        <ReportScroll label="Quarterly progress by rep">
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
        </ReportScroll>
        <p className="border-t border-line px-5 py-3 text-xs text-slate-600">* Quarterly billing efficiency adds up each month&apos;s unique customers.</p>
      </Card>
    </div>
  );
}
