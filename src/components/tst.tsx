import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { num } from "@/lib/format";
import type { RepMetrics, Weekly } from "@/lib/metrics";
import { WEEKS } from "@/lib/period";

/**
 * The B2B SALES TRACKER "<MON>_TST" blocks on screen: same block titles, column names, row labels
 * ("B2B | NAME"), Grand Total row and header colours as the sheet, so a number can be found in the
 * same place in both.
 */

export type TstRow = { id: number; name: string; href?: string; m: RepMetrics };

// Header fills taken from DEC_TST (same as the Excel export)
const BG = {
  revenue: "#CAEFD1", tlb: "#C9DAF8", billing: "#FCE5CD", calls: "#C9DAF8",
  cmt: "#CFE2F3", inv: "#D9E1F2", eom: "#FCE5CD", w1: "#D9EAD3", w2: "#FFE599", w3: "#F4CCCC", w4: "#D9D2E9", dt: "#FFF2CC",
};
export type TstTone = "tlb" | "billing" | "calls";

const pct2 = (a: number, t: number) => (t ? `${((a / t) * 100).toFixed(2)}%` : "0.00%");
const sheetLabel = (name: string) => `B2B | ${name.toUpperCase()}`;

function Th({ children, bg, first }: { children: ReactNode; bg: string; first?: boolean }) {
  const style: CSSProperties = { backgroundColor: bg };
  return (
    <th
      style={style}
      className={`border border-slate-400 px-2 py-1.5 text-center text-xs font-bold whitespace-pre-line text-slate-900 ${first ? "sticky left-0 z-10 min-w-44 text-left" : "min-w-20"}`}
    >
      {children}
    </th>
  );
}

function Td({ children, strong, bg, first, muted }: { children?: ReactNode; strong?: boolean; bg?: string; first?: boolean; muted?: boolean }) {
  return (
    <td
      style={bg ? { backgroundColor: bg } : undefined}
      className={[
        "border border-slate-300 px-2 py-1.5 text-sm whitespace-nowrap",
        first ? "sticky left-0 z-10 bg-white text-left font-semibold" : "text-right tabular-nums",
        strong ? "font-semibold" : "",
        muted ? "text-slate-400" : "",
      ].join(" ")}
    >
      {children}
    </td>
  );
}

function NameCell({ row, total }: { row: { name: string; href?: string }; total?: boolean }) {
  if (total) return <span className="text-red-600">Grand Total</span>;
  return row.href
    ? <Link href={row.href} className="text-slate-900 hover:text-brand hover:underline">{sheetLabel(row.name)}</Link>
    : <>{sheetLabel(row.name)}</>;
}

function Block({ title, bg, note, children }: { title: string; bg: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
      <div style={{ backgroundColor: bg }} className="border-b border-slate-400 py-1.5 text-center text-sm font-bold tracking-wide text-slate-900">
        {title}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">{children}</table>
      </div>
      {note && <p className="px-3 py-2 text-xs text-slate-500">{note}</p>}
    </section>
  );
}

/** REVENUE block: SALES PERSON … BTD (4TH), columns A–Z of the sheet. */
export function RevenueTst({ rows, total }: { rows: TstRow[]; total: RepMetrics }) {
  const all = [...rows.map((r) => ({ ...r, isTotal: false })), { id: 0, name: "Grand Total", m: total, isTotal: true, href: undefined }];
  const weekCols: { cmt: string; sales: string; btd: string; bg: string }[] = [
    { cmt: "1st WEEK\nCMT", sales: "1st WEEK\nSALES", btd: "BTD (1ST)", bg: BG.w1 },
    { cmt: "2nd WEEK\nCMT", sales: "2nd WEEK\nSALES", btd: "BTD (2ND)", bg: BG.w2 },
    { cmt: "W3\nCMT", sales: "W3\nSALES", btd: "W3 BTD", bg: BG.w3 },
    { cmt: "4th WEEK\nCMT", sales: "4th WEEK\nSALES", btd: "BTD (4TH)", bg: BG.w4 },
  ];
  return (
    <Block
      title="REVENUE"
      bg={BG.revenue}
      note="CMT TODAY, CMT UNTIL W2 and INV AS OF NOW are typed into the sheet by hand and are not in the app yet (shown as —)."
    >
      <thead>
        <tr>
          <Th bg={BG.revenue} first>SALES PERSON</Th>
          <Th bg={BG.revenue}>TARGET</Th>
          <Th bg={BG.revenue}>1.1</Th>
          {WEEKS.map((w) => <Th key={w} bg={BG.revenue}>{w}</Th>)}
          <Th bg={BG.revenue}>{"TOTAL\nACH"}</Th>
          <Th bg={BG.revenue}>%AGE</Th>
          <Th bg={BG.revenue}>BTD</Th>
          <Th bg={BG.cmt}>CMT TODAY</Th>
          <Th bg={BG.cmt}>CMT UNTIL W2</Th>
          <Th bg={BG.inv}>INV AS OF NOW</Th>
          <Th bg={BG.eom}>EOM CMT</Th>
          {weekCols.map((c) => [
            <Th key={c.cmt} bg={c.bg}>{c.cmt}</Th>,
            <Th key={c.sales} bg={c.bg}>{c.sales}</Th>,
            <Th key={c.btd} bg={c.bg}>{c.btd}</Th>,
          ])}
        </tr>
      </thead>
      <tbody>
        {all.map((r) => {
          const t = r.m.target.values;
          const ach = r.m.values.total;
          const bg = r.isTotal ? BG.revenue : undefined;
          return (
            <tr key={r.id} className={r.isTotal ? "text-red-600" : "hover:bg-slate-50"}>
              <Td first bg={bg}><NameCell row={r} total={r.isTotal} /></Td>
              <Td bg={bg}>{num(t)}</Td>
              <Td bg={bg}>{num(t * 1.1)}</Td>
              {WEEKS.map((w) => <Td key={w} bg={bg}>{num(r.m.values[w])}</Td>)}
              <Td bg={bg} strong>{num(ach)}</Td>
              <Td bg={bg ?? "#FBE4EC"}>{pct2(ach, t)}</Td>
              <Td bg={bg ?? "#FBE4EC"} strong>{num(t - ach)}</Td>
              <Td bg={bg ?? "#F8D7E3"} muted>—</Td>
              <Td bg={bg ?? "#F8D7E3"} muted>—</Td>
              <Td bg={bg} muted>—</Td>
              <Td bg={bg}>{num(r.m.cmt.total)}</Td>
              {WEEKS.map((w, k) => [
                <Td key={w + "c"} bg={bg ?? weekCols[k].bg + "80"}>{num(r.m.cmt[w])}</Td>,
                <Td key={w + "s"} bg={bg ?? weekCols[k].bg + "80"}>{num(r.m.values[w])}</Td>,
                <Td key={w + "b"} bg={bg ?? weekCols[k].bg + "80"}>{num(r.m.cmt[w] - r.m.values[w])}</Td>,
              ])}
            </tr>
          );
        })}
      </tbody>
    </Block>
  );
}

/** TLB / BILLING EFFICIENCY / EFFECTIVE CALLS block: SALES PERSON | TARGET | W1–W4 | TOTAL ACH | %AGE | BTD | DT */
export function CountTst({ title, tone, rows, total, pick, target, daysLeft, note }: {
  title: string; tone: TstTone; rows: TstRow[]; total: RepMetrics;
  pick: (m: RepMetrics) => Weekly; target: (m: RepMetrics) => number; daysLeft: number; note?: ReactNode;
}) {
  const bg = BG[tone];
  const all = [...rows.map((r) => ({ ...r, isTotal: false })), { id: 0, name: "Grand Total", m: total, isTotal: true, href: undefined }];
  const dt = (btd: number) => (daysLeft ? (btd / daysLeft).toLocaleString("en-PH", { maximumFractionDigits: 1 }) : "—");
  return (
    <Block
      title={title}
      bg={bg}
      note={<>
        {daysLeft ? `DT = BTD ÷ ${daysLeft} working day(s) left this month (Mon–Sat). The sheet currently divides by 2, typed in by hand.` : "DT: month is over."}
        {note ? <> {note}</> : null}
      </>}
    >
      <thead>
        <tr>
          <Th bg={bg} first>SALES PERSON</Th>
          <Th bg={bg}>TARGET</Th>
          {WEEKS.map((w) => <Th key={w} bg={bg}>{w}</Th>)}
          <Th bg={bg}>{"TOTAL\nACH"}</Th>
          <Th bg={bg}>%AGE</Th>
          <Th bg={bg}>BTD</Th>
          <Th bg={BG.dt}>DT</Th>
        </tr>
      </thead>
      <tbody>
        {all.map((r) => {
          const w = pick(r.m);
          const t = target(r.m);
          const rowBg = r.isTotal ? bg : undefined;
          return (
            <tr key={r.id} className={r.isTotal ? "text-red-600" : "hover:bg-slate-50"}>
              <Td first bg={rowBg}><NameCell row={r} total={r.isTotal} /></Td>
              <Td bg={rowBg}>{num(t)}</Td>
              {WEEKS.map((k) => <Td key={k} bg={rowBg}>{num(w[k])}</Td>)}
              <Td bg={rowBg} strong>{num(w.total)}</Td>
              <Td bg={rowBg}>{pct2(w.total, t)}</Td>
              <Td bg={rowBg}>{num(t - w.total)}</Td>
              <Td bg={rowBg ?? "#FFF2CC80"}>{dt(t - w.total)}</Td>
            </tr>
          );
        })}
      </tbody>
    </Block>
  );
}
