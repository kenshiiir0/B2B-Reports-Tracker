import type { ReactNode } from "react";
import { MonthPicker } from "@/components/month-picker";
import { ValueRankBars } from "@/components/stat";
import { Card, CardHeader, PageTitle, ReportScroll } from "@/components/ui";
import { cached } from "@/lib/cache";
import { dateTime, num, percent } from "@/lib/format";
import { getHospitalStats, type HospitalGroup, type HospitalRow, type HospitalStats, type HospitalWeekly } from "@/lib/hospital";
import { parsePeriod, WEEKS, ymString } from "@/lib/period";
import { dayLabel } from "@/lib/rank-format";
import { requirePage } from "@/lib/rbac";
import { lastSuccessfulSync } from "@/lib/sync";

/** Shared by the Hospital Division pages (/hospital/...), which mirror the B2B team reports. */
const cachedLastSync = cached("last-sync-v1", lastSuccessfulSync);
export const amount = (n: number) => (n ? num(n) : "—");
const share = (n: number, of: number) => (of ? percent(n / of) : "—");
const LEAD = "bg-green-100 font-bold text-green-800"; // same as the company ranking

/** Checks access, then loads the month. */
export async function loadHospital(searchParams: Promise<{ ym?: string }>) {
  await requirePage("hospital.view");
  const { year, month } = parsePeriod((await searchParams).ym);
  const [h, last] = await Promise.all([getHospitalStats(year, month), cachedLastSync()]);
  return { year, month, h, lastSynced: last ? dateTime(last.syncedAt) : null };
}

/** Title, month picker and the "not fully loaded" warning; the page's content only shows when there are invoices. */
export function HospitalPage({ title, data, filter, children }: {
  title: string; data: Awaited<ReturnType<typeof loadHospital>>; filter?: ReactNode; children: ReactNode;
}) {
  const { year, month, h, lastSynced } = data;
  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Hospital Division"
        title={title}
        period={{ year, month }}
        subtitle={`HOS and TeleSales invoices from Zoho Books, through ${dayLabel(h.asOf)}. Sales are net of VAT.${lastSynced ? ` Last synced ${lastSynced}.` : ""}`}
        action={<div className="flex flex-wrap items-center gap-2">{filter}<MonthPicker value={ymString(year, month)} /></div>}
      />
      {!h.complete && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {h.expected > h.loaded
            ? `Incomplete: ${num(h.loaded)} of ${num(h.expected)} known hospital invoices are loaded for this month, so the numbers below are too low.`
            : "This month is not fully loaded from Zoho Books yet, so the numbers below may be too low."}
        </p>
      )}
      {h.invoices ? children : <Card className="p-6 text-sm text-slate-600">No hospital invoices are loaded for this month.</Card>}
    </div>
  );
}

/** The two divisions, and how Zoho Books records their salespeople. */
const DIVISIONS: { group: HospitalGroup; first: string }[] = [
  { group: "HOS", first: "Area / salesperson" },
  { group: "TeleSales", first: "Salesperson" },
];

export type Pick = (r: HospitalRow) => HospitalWeekly;

const HighestLegend = ({ what }: { what: string }) => (
  <p className="inline-flex items-center gap-2 rounded-md bg-green-100 px-3 py-1.5 text-sm font-bold text-green-800 ring-1 ring-green-300">
    <span className="inline-block size-3.5 rounded-sm bg-green-500" aria-hidden="true" />
    Green = Highest {what}
  </p>
);

/** One number per week, best first, with each row's place; the highest Total is green. */
function WeeklyTable({ label, first, rows, total, pick, showShare, detail }: {
  label: string; first: string; rows: HospitalRow[]; total: HospitalRow; pick: Pick; showShare?: boolean;
  /** also show invoices, customers and products (Overview) */
  detail?: boolean;
}) {
  const ranked = [...rows].sort((a, b) => pick(b).total - pick(a).total);
  const top = Math.max(0, ...ranked.map((r) => pick(r).total));
  const cells = (r: HospitalRow, lead: boolean) => (
    <>
      {WEEKS.map((w) => <td key={w} className="num">{amount(pick(r)[w])}</td>)}
      <td className={`num font-semibold ${lead ? LEAD : ""}`}>{amount(pick(r).total)}</td>
      {showShare && <td className="num">{share(pick(r).total, pick(total).total)}</td>}
      {detail && <><td className="num">{amount(r.invoices)}</td><td className="num">{amount(r.customers)}</td><td className="num">{amount(r.products)}</td></>}
    </>
  );
  return (
    <ReportScroll label={label}>
      <table className="data min-w-[40rem]">
        <thead>
          <tr>
            <th scope="col" className="num">Rank</th>
            <th scope="col">{first}</th>
            {WEEKS.map((w) => <th key={w} scope="col" className="num">{w}</th>)}
            <th scope="col" className="num">Total</th>
            {showShare && <th scope="col" className="num">Share</th>}
            {detail && <><th scope="col" className="num">Invoices</th><th scope="col" className="num">Customers</th><th scope="col" className="num">Products</th></>}
          </tr>
        </thead>
        <tbody>
          {ranked.map((r, i) => (
            <tr key={r.name}>
              <td className="num">{pick(r).total > 0 ? i + 1 : "—"}</td>
              <td className="font-semibold">{r.name}</td>
              {cells(r, top > 0 && pick(r).total === top)}
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="total"><td /><td>Grand total</td>{cells(total, false)}</tr></tfoot>
      </table>
    </ReportScroll>
  );
}

/** HOS vs TeleSales per week. */
export function DivisionTable({ h, title, description, what, pick, showShare, detail }: {
  h: HospitalStats; title: string; description: string; what: string; pick: Pick; showShare?: boolean; detail?: boolean;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} action={<HighestLegend what={what} />} />
      <WeeklyTable label={title} first="Division" rows={h.groups} total={h.all} pick={pick} showShare={showShare} detail={detail} />
    </Card>
  );
}

/** Everyone ranked inside their own division. */
export function DivisionRankings({ h, what, fmt, pick, showShare }: {
  h: HospitalStats; what: string; fmt: (n: number) => string; pick: Pick; showShare?: boolean;
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      {DIVISIONS.map(({ group }) => (
        <ValueRankBars key={group} title={`${group} ranking by ${what}`} fmt={fmt} share={showShare}
          description={showShare ? `Share = part of ${group} sales` : undefined}
          rows={h.people.filter((p) => p.group === group).map((p) => ({ name: p.name, value: pick(p).total }))} />
      ))}
    </div>
  );
}

/** One weekly table per division, or for `only` one of them. */
export function DivisionWeekly({ h, title, note, what, pick, showShare, only }: {
  h: HospitalStats; title: string; note: string; what: string; pick: Pick; showShare?: boolean; only?: HospitalGroup;
}) {
  return DIVISIONS.filter((d) => !only || d.group === only).map(({ group, first }) => (
    <Card key={group}>
      <CardHeader title={`${group} ${title}`} description={note} action={<HighestLegend what={what} />} />
      <WeeklyTable label={`${group} ${title}`} first={first} rows={h.people.filter((p) => p.group === group)}
        total={h.groups.find((g) => g.group === group)!} pick={pick} showShare={showShare} />
    </Card>
  ));
}

export function TopTable({ label, first, second, rows, total }: {
  label: string; first: string; second: string; rows: { name: string; sales: number; count: number }[]; total: number;
}) {
  return (
    <ReportScroll label={label}>
      <table className="data min-w-[26rem]">
        <thead>
          <tr>
            <th scope="col">{first}</th>
            <th scope="col" className="num">{second}</th>
            <th scope="col" className="num">Sales (₱)</th>
            <th scope="col" className="num">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="font-semibold">{r.name}</td>
              <td className="num">{amount(r.count)}</td>
              <td className="num">{amount(r.sales)}</td>
              <td className="num">{share(r.sales, total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ReportScroll>
  );
}
