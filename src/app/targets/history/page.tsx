import Link from "next/link";
import { and, count, countDistinct, desc, eq, inArray, max, sql } from "drizzle-orm";
import { MonthPicker } from "@/components/month-picker";
import { Card, PageTitle, ReportScroll } from "@/components/ui";
import { db, s } from "@/db";
import { dateTime, num, peso } from "@/lib/format";
import { parsePeriod, periodLabel, ymString } from "@/lib/period";
import { requireTargetViewer } from "@/lib/rbac";
import { fieldLabel, isMoneyField, KIND_LABEL, type TargetChangeKind } from "@/lib/target-history";

const PER_PAGE = 10;

/** Order of fields inside one save: core KPIs, products, then commitments. */
const fieldRank = (f: string) => (f === "values" ? 0 : f === "tlb" ? 1 : f === "billing" ? 2 : f === "calls" ? 3 : f.startsWith("nb:") ? 4 : 5);

export default async function TargetHistoryPage({ searchParams }: { searchParams: Promise<{ ym?: string; all?: string; p?: string }> }) {
  await requireTargetViewer();
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const all = sp.all === "1";
  const page = Math.max(1, Number(sp.p) || 1);
  const ym = ymString(year, month);

  const d = db();
  const where = all ? undefined : and(eq(s.targetChanges.year, year), eq(s.targetChanges.month, month));
  const editor = sql<string | null>`(select short_name from users where users.id = ${s.targetChanges.changedBy})`;
  const [batches, [{ total }], [lastSaved]] = await d.batch([
    d.select({
      batchId: s.targetChanges.batchId, kind: s.targetChanges.kind, year: s.targetChanges.year, month: s.targetChanges.month,
      at: max(s.targetChanges.changedAt), by: editor, changes: count(),
    }).from(s.targetChanges).where(where)
      .groupBy(s.targetChanges.batchId, s.targetChanges.kind, s.targetChanges.year, s.targetChanges.month, s.targetChanges.changedBy)
      .orderBy(desc(max(s.targetChanges.changedAt))).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    d.select({ total: countDistinct(s.targetChanges.batchId) }).from(s.targetChanges).where(where),
    // before the history existed, only "last saved" was kept on each target
    d.select({ at: s.targets.updatedAt, by: s.users.shortName }).from(s.targets).leftJoin(s.users, eq(s.users.id, s.targets.updatedBy))
      .where(and(eq(s.targets.year, year), eq(s.targets.month, month))).orderBy(desc(s.targets.updatedAt)).limit(1),
  ]);

  const rows = batches.length
    ? await d.select({
        batchId: s.targetChanges.batchId, field: s.targetChanges.field, oldValue: s.targetChanges.oldValue, newValue: s.targetChanges.newValue,
        rep: s.users.shortName,
      }).from(s.targetChanges).innerJoin(s.users, eq(s.users.id, s.targetChanges.userId))
        .where(inArray(s.targetChanges.batchId, batches.map((b) => b.batchId)))
    : [];
  const byBatch = new Map<string, typeof rows>();
  for (const r of rows) byBatch.set(r.batchId, [...(byBatch.get(r.batchId) ?? []), r]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const href = (q: { all?: boolean; p?: number }) => {
    const u = new URLSearchParams({ ym });
    if (q.all ?? all) u.set("all", "1");
    if (q.p && q.p > 1) u.set("p", String(q.p));
    return `/targets/history?${u}`;
  };
  const tab = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold ${active ? "bg-brand text-brand-foreground" : "text-slate-700 hover:bg-brand-soft"}`;
  const btn = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold text-ink hover:bg-brand-soft";

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Setup" title="Target edit history"
        period={all ? undefined : { year, month }}
        subtitle={<Link href={`/targets?ym=${ym}`} className="font-semibold text-brand hover:underline">← Back to Target management</Link>}
        action={!all && <MonthPicker value={ym} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-white p-1" role="tablist" aria-label="Which changes">
          <Link href={href({ all: false })} className={tab(!all)} aria-current={!all ? "page" : undefined}>{periodLabel(year, month)}</Link>
          <Link href={href({ all: true })} className={tab(all)} aria-current={all ? "page" : undefined}>All months</Link>
        </div>
        <p className="text-sm text-slate-600">{total} {total === 1 ? "save" : "saves"} · newest first</p>
      </div>

      {batches.length === 0 && (
        <Card className="px-6 py-10 text-center">
          <p className="font-semibold text-ink">No changes recorded {all ? "yet" : `for ${periodLabel(year, month)}`}.</p>
          <p className="mt-1 text-sm text-slate-600">
            Every save on the Targets page (targets, copy last month, weekly commitments) is listed here from 12 Dec 2026.
            {!all && lastSaved && <> Before that, these targets were last saved{lastSaved.by ? <> by <b>{lastSaved.by}</b></> : null} on {dateTime(lastSaved.at)}.</>}
          </p>
        </Card>
      )}

      <ol className="space-y-4">
        {batches.map((b) => {
          const list = (byBatch.get(b.batchId) ?? []).sort((x, y) => x.rep.localeCompare(y.rep) || fieldRank(x.field) - fieldRank(y.field) || x.field.localeCompare(y.field));
          return (
            <li key={b.batchId}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="text-[15px] font-semibold text-ink">
                      {KIND_LABEL[b.kind as TargetChangeKind] ?? b.kind}
                      {all && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-hover">{periodLabel(b.year, b.month)}</span>}
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-600">
                      by <b className="text-ink">{b.by ?? "a removed account"}</b> · {b.at ? dateTime(b.at) : "—"} · {b.changes} {b.changes === 1 ? "change" : "changes"}
                    </p>
                  </div>
                  <Link href={`/targets?ym=${ymString(b.year, b.month)}`} className="text-sm font-semibold text-brand hover:underline">Open these targets →</Link>
                </div>
                <ReportScroll label="Changes in this save">
                  <table className="data">
                    <thead><tr><th>Rep</th><th>Field</th><th className="num">Was</th><th className="num">Now</th><th className="num">Change</th></tr></thead>
                    <tbody>
                      {list.map((r, i) => {
                        const money = isMoneyField(r.field);
                        const f = (v: number) => (money ? peso(v) : num(v));
                        const was = r.oldValue === null ? null : Number(r.oldValue);
                        const now = Number(r.newValue);
                        const diff = now - (was ?? 0);
                        return (
                          <tr key={i}>
                            <td className="font-medium text-ink">{list[i - 1]?.rep === r.rep ? "" : r.rep}</td>
                            <td>{fieldLabel(r.field)}</td>
                            <td className="num text-slate-500">{was === null ? <span className="text-slate-400">not set</span> : f(was)}</td>
                            <td className="num font-semibold text-ink">{f(now)}</td>
                            <td className={`num font-semibold ${diff > 0 ? "text-green-700" : diff < 0 ? "text-red-700" : "text-slate-500"}`}>
                              {diff > 0 ? "+" : diff < 0 ? "−" : ""}{f(Math.abs(diff))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </ReportScroll>
              </Card>
            </li>
          );
        })}
      </ol>

      {pages > 1 && (
        <nav aria-label="History pages" className="flex items-center justify-between gap-3 text-sm text-slate-600">
          {page > 1 ? <Link href={href({ p: page - 1 })} className={btn}>← Newer</Link> : <span className={`${btn} opacity-40`}>← Newer</span>}
          <span>Page {page} of {pages}</span>
          {page < pages ? <Link href={href({ p: page + 1 })} className={btn}>Older →</Link> : <span className={`${btn} opacity-40`}>Older →</span>}
        </nav>
      )}
    </div>
  );
}
