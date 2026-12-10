import type { ReactNode } from "react";
import Link from "next/link";
import { num, percent } from "@/lib/format";
import type { RepMetrics, Weekly } from "@/lib/metrics";
import { WEEKS } from "@/lib/period";

/**
 * The B2B SALES TRACKER "<MON>_TST" blocks on screen: same block titles, column names, row labels
 * ("B2B | NAME") and Grand Total row as the sheet, so a number can be found in the same place in both.
 * Styled like the rest of the app (white cards, slate headers); each block keeps a thin top accent
 * in place of the sheet's coloured header fills.
 */

export type TstRow = { id: number; name: string; href?: string; m: RepMetrics };

// One accent per block (3px top border), replacing the sheet's pastel header fills
const ACCENT = { revenue: "#61A644", tlb: "#1EA0DA", billing: "#F59E0B", calls: "#8B5CF6" };
export type TstTone = "tlb" | "billing" | "calls";

const pct2 = (a: number, t: number) => (t ? percent(a / t) : "0.00%");
const sheetLabel = (name: string) => `B2B | ${name.toUpperCase()}`;

function Th({ children, first }: { children: ReactNode; first?: boolean }) {
  return (
    <th
      className={[
        "border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[11px] font-semibold tracking-wide whitespace-pre-line text-slate-500 uppercase",
        first ? "sticky left-0 z-10 min-w-44 text-left" : "min-w-20 text-right",
      ].join(" ")}
    >
      {children}
    </th>
  );
}

function Td({ children, strong, first, total }: { children?: ReactNode; strong?: boolean; first?: boolean; total?: boolean }) {
  return (
    <td
      className={[
        "px-4 py-3 text-sm whitespace-nowrap",
        total ? "border-t border-[#E2E8F0] bg-[#F8FAFC] font-bold text-[#0F172A]" : "border-b border-slate-100",
        first ? `sticky left-0 z-10 text-left font-semibold ${total ? "" : "bg-white text-slate-900"}` : "text-right tabular-nums",
        strong && !total ? "font-semibold text-slate-900" : "",
        !first && !strong && !total ? "text-slate-700" : "",
      ].join(" ")}
    >
      {children}
    </td>
  );
}

/** %AGE: the sheet's percentage in a soft pill with a slim bar; green once the target is reached. */
function PctCell({ actual, target }: { actual: number; target: number }) {
  const ratio = target ? actual / target : 0;
  const done = target > 0 && ratio >= 1;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 sm:block" aria-hidden="true">
        <span className={`block h-full rounded-full ${done ? "bg-[#61A644]" : "bg-[#1EA0DA]"}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </span>
      <span className={`inline-flex min-w-[4.5rem] justify-end rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${done ? "bg-[#ECFDF5] text-green-800" : "bg-slate-100 text-slate-700"}`}>
        {pct2(actual, target)}
      </span>
    </span>
  );
}

function NameCell({ row, total }: { row: { name: string; href?: string }; total?: boolean }) {
  if (total) return <>Grand Total</>;
  return row.href
    ? <Link href={row.href} className="text-slate-900 hover:text-[#1EA0DA] hover:underline">{sheetLabel(row.name)}</Link>
    : <>{sheetLabel(row.name)}</>;
}

function Block({ title, accent, note, children }: { title: string; accent: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm" style={{ borderTop: `3px solid ${accent}` }}>
      <div className="border-b border-[#E2E8F0] px-5 py-3.5 text-sm font-bold tracking-wide text-slate-900">
        {title}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">{children}</table>
      </div>
      {note && <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">{note}</p>}
    </section>
  );
}

/** REVENUE block: SALES PERSON … BTD (the sheet's columns to the right of BTD are left out on screen). */
export function RevenueTst({ rows, total }: { rows: TstRow[]; total: RepMetrics }) {
  const all = [...rows.map((r) => ({ ...r, isTotal: false })), { id: 0, name: "Grand Total", m: total, isTotal: true, href: undefined }];
  return (
    <Block title="REVENUE" accent={ACCENT.revenue}>
      <thead>
        <tr>
          <Th first>SALES PERSON</Th>
          <Th>TARGET</Th>
          <Th>110%</Th>
          {WEEKS.map((w) => <Th key={w}>{w}</Th>)}
          <Th>{"TOTAL\nACH"}</Th>
          <Th>%AGE</Th>
          <Th>BTD</Th>
        </tr>
      </thead>
      <tbody>
        {all.map((r) => {
          const t = r.m.target.values;
          const ach = r.m.values.total;
          const tot = r.isTotal;
          return (
            <tr key={r.id} className={tot ? "" : "hover:bg-slate-50/70"}>
              <Td first total={tot}><NameCell row={r} total={tot} /></Td>
              <Td total={tot}>{num(t)}</Td>
              <Td total={tot}>{num(t * 1.1)}</Td>
              {WEEKS.map((w) => <Td key={w} total={tot}>{num(r.m.values[w])}</Td>)}
              <Td total={tot} strong>{num(ach)}</Td>
              <Td total={tot}><PctCell actual={ach} target={t} /></Td>
              <Td total={tot} strong>{num(t - ach)}</Td>
            </tr>
          );
        })}
      </tbody>
    </Block>
  );
}

/** TLB / BILLING EFFICIENCY / EFFECTIVE CALLS block: SALES PERSON | TARGET | W1–W4 | TOTAL ACH | %AGE | BTD, plus DT when daysLeft is given. */
export function CountTst({ title, tone, rows, total, pick, target, daysLeft, note }: {
  title: string; tone: TstTone; rows: TstRow[]; total: RepMetrics;
  pick: (m: RepMetrics) => Weekly; target: (m: RepMetrics) => number; daysLeft?: number; note?: ReactNode;
}) {
  const all = [...rows.map((r) => ({ ...r, isTotal: false })), { id: 0, name: "Grand Total", m: total, isTotal: true, href: undefined }];
  const showDt = daysLeft !== undefined;
  const dt = (btd: number) => (daysLeft ? (btd / daysLeft).toLocaleString("en-PH", { maximumFractionDigits: 1 }) : "—");
  return (
    <Block
      title={title}
      accent={ACCENT[tone]}
      note={<>
        {!showDt ? null : daysLeft ? `DT = BTD ÷ ${daysLeft} working day(s) left this month (Mon–Sat). The sheet currently divides by 2, typed in by hand.` : "DT: month is over."}
        {note ? <> {note}</> : null}
      </>}
    >
      <thead>
        <tr>
          <Th first>SALES PERSON</Th>
          <Th>TARGET</Th>
          {WEEKS.map((w) => <Th key={w}>{w}</Th>)}
          <Th>{"TOTAL\nACH"}</Th>
          <Th>%AGE</Th>
          <Th>BTD</Th>
          {showDt && <Th>DT</Th>}
        </tr>
      </thead>
      <tbody>
        {all.map((r) => {
          const w = pick(r.m);
          const t = target(r.m);
          const tot = r.isTotal;
          return (
            <tr key={r.id} className={tot ? "" : "hover:bg-slate-50/70"}>
              <Td first total={tot}><NameCell row={r} total={tot} /></Td>
              <Td total={tot}>{num(t)}</Td>
              {WEEKS.map((k) => <Td key={k} total={tot}>{num(w[k])}</Td>)}
              <Td total={tot} strong>{num(w.total)}</Td>
              <Td total={tot}><PctCell actual={w.total} target={t} /></Td>
              <Td total={tot}>{num(t - w.total)}</Td>
              {showDt && <Td total={tot}>{dt(t - w.total)}</Td>}
            </tr>
          );
        })}
      </tbody>
    </Block>
  );
}
