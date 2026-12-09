import type { ReactNode } from "react";
import Link from "next/link";
import { Card, CardHeader } from "@/components/ui";
import { num, percent } from "@/lib/format";
import type { RepMetrics, Weekly } from "@/lib/metrics";
import { WEEKS } from "@/lib/period";

/**
 * The B2B SALES TRACKER "<MON>_TST" blocks on screen: same columns and numbers as the sheet
 * (TARGET, 110%, W1–W4, TOTAL ACH, %AGE, BTD, DT), styled like the rest of the app.
 * Rep names are shown without the sheet's "B2B | " prefix; the card header carries a B2B badge instead.
 */

export type TstRow = { id: number; name: string; href?: string; m: RepMetrics };

const BORDER = "border-[#E2E8F0]";
const TH = `border-b ${BORDER} bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold whitespace-nowrap text-slate-600`;
const TD = `border-b border-slate-100 px-3 py-2.5 text-sm whitespace-nowrap`;
const FOOT = `border-t ${BORDER} bg-[#F8FAFC] px-3 py-2.5 text-sm font-bold whitespace-nowrap text-[#0F172A]`;

export function B2bBadge() {
  return <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-sky-700">B2B</span>;
}

/** "?" helper next to a column header: hover (or focus) shows the explanation. */
export function InfoTip({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      title={text}
      aria-label={text}
      className="ml-1 inline-flex size-3.5 cursor-help items-center justify-center rounded-full border border-slate-400 align-[-1px] text-[9px] leading-none font-bold text-slate-500 outline-none focus:ring-2 focus:ring-[#1EA0DA]/40"
    >
      i
    </span>
  );
}

/**
 * %AGE cell: the sheet's percentage (2 decimals) in a soft pill with a thin bar.
 * Green = target reached or on pace for today; red = behind pace. Without a pace only "reached" is green.
 */
export function PctPill({ actual, target, pace }: { actual: number; target: number; pace?: number }) {
  const ratio = target ? actual / target : 0;
  const good = target > 0 && (ratio >= 1 || (pace !== undefined && pace > 0 && ratio >= pace));
  const bad = target > 0 && !good && pace !== undefined && pace > 0;
  const tone = good ? "bg-[#ECFDF5] text-green-800" : bad ? "bg-[#FEF2F2] text-red-700" : "bg-slate-100 text-slate-600";
  const bar = good ? "bg-[#61A644]" : bad ? "bg-red-400" : "bg-slate-400";
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 sm:block" aria-hidden="true">
        <span className={`block h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </span>
      <span className={`inline-flex min-w-[4.5rem] justify-end rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${tone}`}>
        {target ? percent(ratio) : "0.00%"}
      </span>
    </span>
  );
}

function RepCell({ row }: { row: { name: string; href?: string } }) {
  return (
    <td className={`${TD} sticky left-0 z-10 bg-white text-left font-medium text-slate-900`}>
      {row.href ? <Link href={row.href} className="hover:text-[#1EA0DA] hover:underline">{row.name}</Link> : row.name}
    </td>
  );
}

const Num = ({ children, strong, muted }: { children: ReactNode; strong?: boolean; muted?: boolean }) => (
  <td className={`${TD} text-right tabular-nums ${strong ? "font-semibold text-slate-900" : muted ? "text-slate-400" : "text-slate-700"}`}>{children}</td>
);
const Foot = ({ children, first }: { children: ReactNode; first?: boolean }) => (
  <td className={`${FOOT} ${first ? "sticky left-0 z-10 text-left" : "text-right tabular-nums"}`}>{children}</td>
);
const Head = ({ children, first }: { children: ReactNode; first?: boolean }) => (
  <th className={`${TH} ${first ? "sticky left-0 z-20 min-w-36 text-left" : "text-right"}`}>{children}</th>
);
const zeroMuted = (n: number) => ({ muted: n === 0 });

/** Table + helper text. `embedded` = inside another card (the Overview's tabbed card); otherwise its own card. */
function Block({ title, note, embedded, children }: { title: string; note?: ReactNode; embedded?: boolean; children: ReactNode }) {
  const body = (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">{children}</table>
      </div>
      {note && <p className="px-5 py-3 text-xs text-slate-500">{note}</p>}
    </>
  );
  if (embedded) return body;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={<span className="inline-flex items-center gap-2">{title} <B2bBadge /></span>} />
      {body}
    </Card>
  );
}

/** REVENUE block: SALES PERSON … BTD (the sheet's columns to the right of BTD are left out on screen). */
export function RevenueTst({ rows, total, pace, embedded, note }: {
  rows: TstRow[]; total: RepMetrics; pace?: number; embedded?: boolean; note?: ReactNode;
}) {
  const t = total.target.values, ach = total.values.total;
  return (
    <Block title="Revenue" embedded={embedded} note={note}>
      <thead>
        <tr>
          <Head first>Sales person</Head>
          <Head>Target</Head>
          <Head>110%</Head>
          {WEEKS.map((w) => <Head key={w}>{w}</Head>)}
          <Head>Total ACH</Head>
          <Head>%AGE</Head>
          <Head>BTD<InfoTip text="BTD (balance to do) = Target − Total ACH" /></Head>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const tg = r.m.target.values, a = r.m.values.total;
          return (
            <tr key={r.id} className="hover:bg-slate-50/70">
              <RepCell row={r} />
              <Num>{num(tg)}</Num>
              <Num>{num(tg * 1.1)}</Num>
              {WEEKS.map((w) => <Num key={w} {...zeroMuted(r.m.values[w])}>{num(r.m.values[w])}</Num>)}
              <Num strong>{num(a)}</Num>
              <td className={`${TD} text-right`}><PctPill actual={a} target={tg} pace={pace} /></td>
              <Num strong>{num(tg - a)}</Num>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <Foot first>Grand Total</Foot>
          <Foot>{num(t)}</Foot>
          <Foot>{num(t * 1.1)}</Foot>
          {WEEKS.map((w) => <Foot key={w}>{num(total.values[w])}</Foot>)}
          <Foot>{num(ach)}</Foot>
          <Foot><PctPill actual={ach} target={t} pace={pace} /></Foot>
          <Foot>{num(t - ach)}</Foot>
        </tr>
      </tfoot>
    </Block>
  );
}

/** TLB / BILLING EFFICIENCY / EFFECTIVE CALLS block: SALES PERSON | TARGET | W1–W4 | TOTAL ACH | %AGE | BTD, plus DT when daysLeft is given. */
export function CountTst({ title, rows, total, pick, target, daysLeft, note, pace, embedded }: {
  title: string; rows: TstRow[]; total: RepMetrics;
  pick: (m: RepMetrics) => Weekly; target: (m: RepMetrics) => number; daysLeft?: number; note?: ReactNode;
  pace?: number; embedded?: boolean;
}) {
  const showDt = daysLeft !== undefined;
  const dt = (btd: number) => (daysLeft ? (btd / daysLeft).toLocaleString("en-PH", { maximumFractionDigits: 1 }) : "—");
  const dtHelp = daysLeft
    ? `DT (daily target) = BTD ÷ remaining working days (${daysLeft} Mon–Sat day${daysLeft === 1 ? "" : "s"} left this month, today included)`
    : "DT (daily target) = BTD ÷ remaining working days. This month is over, so there is no DT.";
  const tw = pick(total), tt = target(total);
  return (
    <Block title={title} note={note} embedded={embedded}>
      <thead>
        <tr>
          <Head first>Sales person</Head>
          <Head>Target</Head>
          {WEEKS.map((w) => <Head key={w}>{w}</Head>)}
          <Head>Total ACH</Head>
          <Head>%AGE</Head>
          <Head>BTD<InfoTip text="BTD (balance to do) = Target − Total ACH" /></Head>
          {showDt && <Head>DT<InfoTip text={dtHelp} /></Head>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const w = pick(r.m), t = target(r.m);
          return (
            <tr key={r.id} className="hover:bg-slate-50/70">
              <RepCell row={r} />
              <Num>{num(t)}</Num>
              {WEEKS.map((k) => <Num key={k} {...zeroMuted(w[k])}>{num(w[k])}</Num>)}
              <Num strong>{num(w.total)}</Num>
              <td className={`${TD} text-right`}><PctPill actual={w.total} target={t} pace={pace} /></td>
              <Num>{num(t - w.total)}</Num>
              {showDt && <Num>{dt(t - w.total)}</Num>}
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <Foot first>Grand Total</Foot>
          <Foot>{num(tt)}</Foot>
          {WEEKS.map((k) => <Foot key={k}>{num(tw[k])}</Foot>)}
          <Foot>{num(tw.total)}</Foot>
          <Foot><PctPill actual={tw.total} target={tt} pace={pace} /></Foot>
          <Foot>{num(tt - tw.total)}</Foot>
          {showDt && <Foot>{dt(tt - tw.total)}</Foot>}
        </tr>
      </tfoot>
    </Block>
  );
}

const KPIS: { label: string; pick: (m: RepMetrics) => number; target: (m: RepMetrics) => number }[] = [
  { label: "Revenue", pick: (m) => m.values.total, target: (m) => m.target.values },
  { label: "TLB", pick: (m) => m.tlb.total, target: (m) => m.target.tlb },
  { label: "Billing Efficiency", pick: (m) => m.billing.total, target: (m) => m.target.billing },
  { label: "Effective Calls", pick: (m) => m.calls.total, target: (m) => m.target.calls },
];

/** All four KPIs side by side: TOTAL ACH of TARGET and %AGE per rep (same numbers as the four blocks). */
export function KpiSummaryTst({ rows, total, pace }: { rows: TstRow[]; total: RepMetrics; pace?: number }) {
  const cell = (m: RepMetrics, k: (typeof KPIS)[number], foot?: boolean) => (
    <div className="flex flex-col items-end gap-1">
      <PctPill actual={k.pick(m)} target={k.target(m)} pace={pace} />
      <span className={`text-xs tabular-nums ${foot ? "font-semibold text-slate-700" : "text-slate-500"}`}>
        {num(k.pick(m))} <span className="text-slate-400">of {num(k.target(m))}</span>
      </span>
    </div>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <Head first>Sales person</Head>
            {KPIS.map((k) => <Head key={k.label}>{k.label}</Head>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50/70">
              <RepCell row={r} />
              {KPIS.map((k) => <td key={k.label} className={`${TD} text-right`}>{cell(r.m, k)}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <Foot first>Grand Total</Foot>
            {KPIS.map((k) => <Foot key={k.label}>{cell(total, k, true)}</Foot>)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
