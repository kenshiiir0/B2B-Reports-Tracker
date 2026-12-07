import ExcelJS from "exceljs";
import { getMonthlyMetrics, type Rep, type RepMetrics } from "./metrics";
import { monthRange, nowInManila, WEEKS } from "./period";

/**
 * The Overview as an Excel file in the same layout as the B2B SALES TRACKER "<MON>_TST" sheet:
 * REVENUE, TLB, BILLING EFFICIENCY and EFFECTIVE CALLS blocks with live formulas
 * (1.1, TOTAL ACH, %AGE, BTD, DT, EOM CMT, weekly BTD, Grand Total), plus a "<MONTH>_NEW BRANDS" sheet.
 * Formulas also carry their computed result, so the file shows numbers even before Excel recalculates.
 */

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

// Fill colours taken from DEC_TST
const C = {
  revenue: "FFCAEFD1", tlb: "FFC9DAF8", billing: "FFFCE5CD", calls: "FFC9DAF8",
  cmt: "FFCFE2F3", inv: "FFD9E1F2", eom: "FFFCE5CD", w1: "FFD9EAD3", w2: "FFFFE599", w3: "FFF4CCCC", w4: "FFD9D2E9",
  total: "FFD9EAD3", dt: "FFFFF2CC",
};
const PESO = "#,##0";
const PCT = "0.00%";

type Cell = ExcelJS.Cell;
const fill = (c: Cell, argb: string) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb } });
const border = (c: Cell) =>
  (c.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } });
const f = (formula: string, result: number) => ({ formula, result: Number.isFinite(result) ? result : 0 });
const ratio = (a: number, b: number) => (b ? a / b : 0);

/** Mon–Sat working days left in the month, counting today. 0 for past months. */
function workingDaysLeft(year: number, month: number) {
  const now = nowInManila();
  const last = Number(monthRange(year, month).end.slice(8));
  let from: number;
  if (year < now.year || (year === now.year && month < now.month)) return 0;
  else if (year === now.year && month === now.month) from = now.day;
  else from = 1;
  let n = 0;
  for (let d = from; d <= last; d++) if (new Date(Date.UTC(year, month - 1, d)).getUTCDay() !== 0) n++;
  return n;
}

function styleRow(row: ExcelJS.Row, from: number, to: number, opts: { argb?: string; bold?: boolean; fmt?: Record<number, string> } = {}) {
  for (let c = from; c <= to; c++) {
    const cell = row.getCell(c);
    border(cell);
    cell.font = { name: "Times New Roman", size: 11, bold: opts.bold ?? true };
    if (opts.argb) fill(cell, opts.argb);
    if (opts.fmt?.[c]) cell.numFmt = opts.fmt[c];
  }
}

function header(ws: ExcelJS.Worksheet, r: number, labels: [string, string][]) {
  const row = ws.getRow(r);
  labels.forEach(([label, argb], i) => {
    const cell = row.getCell(i + 1);
    cell.value = label;
    fill(cell, argb);
    border(cell);
    cell.font = { name: "Times New Roman", size: 11, bold: true };
    cell.alignment = { wrapText: true, vertical: "middle", horizontal: i === 0 ? "left" : "center" };
  });
  row.height = 30;
}

function title(ws: ExcelJS.Worksheet, r: number, text: string, argb: string) {
  ws.mergeCells(r, 1, r, 10);
  const cell = ws.getCell(r, 1);
  cell.value = text;
  fill(cell, argb);
  cell.font = { name: "Times New Roman", size: 12, bold: true };
  cell.alignment = { horizontal: "center" };
}

const label = (rep: Rep) => `B2B | ${rep.shortName.toUpperCase()}`;

/** REVENUE block, rows start..start+n+1. Returns the next free row. */
function revenueBlock(ws: ExcelJS.Worksheet, start: number, rows: { rep: Rep; m: RepMetrics }[]) {
  title(ws, start, "REVENUE", C.revenue);
  const h = start + 1;
  header(ws, h, [
    ["SALES PERSON", C.revenue], ["TARGET", C.revenue], ["1.1", C.revenue],
    ["W1", C.revenue], ["W2", C.revenue], ["W3", C.revenue], ["W4", C.revenue],
    ["TOTAL\nACH", C.revenue], ["%AGE", C.revenue], ["BTD", C.revenue],
    ["CMT", C.cmt], ["INV AS OF NOW", C.inv], ["EOM CMT", C.eom],
    ["1st WEEK\nCMT", C.w1], ["1st WEEK\nSALES", C.w1], ["BTD (1ST)", C.w1],
    ["2nd WEEK\nCMT", C.w2], ["2nd WEEK\nSALES", C.w2], ["BTD (2ND)", C.w2],
    ["3rd WEEK\nCMT", C.w3], ["3rd WEEK\nSALES", C.w3], ["BTD (3RD)", C.w3],
    ["4th WEEK\nCMT", C.w4], ["4th WEEK\nSALES", C.w4], ["BTD (4TH)", C.w4],
    ["CURRENT\nACH", C.revenue], ["FINAL NO", C.revenue], ["%AGE", C.revenue],
  ]);
  const first = h + 1;
  const last = first + rows.length - 1;
  const fmt: Record<number, string> = {};
  for (let c = 2; c <= 28; c++) fmt[c] = PESO;
  fmt[9] = PCT;
  fmt[28] = PCT;

  rows.forEach(({ rep, m }, i) => {
    const r = first + i;
    const row = ws.getRow(r);
    const t = m.target.values;
    const ach = m.values.total;
    const cmt = m.cmt.total;
    row.getCell(1).value = label(rep);
    row.getCell(2).value = t;
    row.getCell(3).value = f(`B${r}*1.1`, t * 1.1);
    WEEKS.forEach((w, k) => (row.getCell(4 + k).value = m.values[w]));
    row.getCell(8).value = f(`SUM(D${r}:G${r})`, ach);
    row.getCell(9).value = f(`IFERROR(H${r}/B${r},0)`, ratio(ach, t));
    row.getCell(10).value = f(`B${r}-H${r}`, t - ach);
    row.getCell(11).value = cmt;
    row.getCell(12).value = null; // INV AS OF NOW: typed in by hand, as in the sheet
    row.getCell(13).value = f(`N${r}+Q${r}+T${r}+W${r}`, cmt);
    WEEKS.forEach((w, k) => {
      const col = 14 + k * 3; // N, Q, T, W
      const L = (n: number) => ws.getColumn(n).letter;
      row.getCell(col).value = m.cmt[w];
      row.getCell(col + 1).value = m.values[w];
      row.getCell(col + 2).value = f(`${L(col)}${r}-${L(col + 1)}${r}`, m.cmt[w] - m.values[w]);
    });
    row.getCell(26).value = f(`H${r}`, ach);
    row.getCell(27).value = f(`H${r}+L${r}`, ach);
    row.getCell(28).value = f(`IFERROR(AA${r}/B${r},0)`, ratio(ach, t));
    styleRow(row, 1, 28, { fmt, bold: true });
    for (const [c, argb] of [[11, C.cmt], [12, C.inv], [13, C.eom], [14, C.w1], [15, C.w1], [16, C.w1], [17, C.w2], [18, C.w2], [19, C.w2], [20, C.w3], [21, C.w3], [22, C.w3], [23, C.w4], [24, C.w4], [25, C.w4]] as const) {
      fill(row.getCell(c), argb);
    }
  });

  // Grand Total
  const g = last + 1;
  const row = ws.getRow(g);
  const sum = (col: string) => `SUM(${col}${first}:${col}${last})`;
  const tot = (fn: (m: RepMetrics) => number) => rows.reduce((a, x) => a + fn(x.m), 0);
  row.getCell(1).value = "Grand Total";
  const T = tot((m) => m.target.values);
  const A = tot((m) => m.values.total);
  row.getCell(2).value = f(sum("B"), T);
  row.getCell(3).value = f(`B${g}*1.1`, T * 1.1);
  WEEKS.forEach((w, k) => {
    const col = ws.getColumn(4 + k).letter;
    row.getCell(4 + k).value = f(sum(col), tot((m) => m.values[w]));
  });
  row.getCell(8).value = f(sum("H"), A);
  row.getCell(9).value = f(`IFERROR(H${g}/B${g},0)`, ratio(A, T));
  row.getCell(10).value = f(sum("J"), T - A);
  for (let c = 11; c <= 27; c++) {
    const col = ws.getColumn(c).letter;
    row.getCell(c).value = { formula: sum(col) };
  }
  row.getCell(28).value = f(`IFERROR(AA${g}/B${g},0)`, ratio(A, T));
  styleRow(row, 1, 28, { argb: C.total, fmt });
  return g + 3;
}

/** TLB / BILLING EFFICIENCY / EFFECTIVE CALLS block: SALES PERSON | TARGET | W1–W4 | TOTAL ACH | %AGE | BTD | DT */
function countBlock(
  ws: ExcelJS.Worksheet, start: number, name: string, argb: string, rows: { rep: Rep; m: RepMetrics }[],
  pick: (m: RepMetrics) => { w: RepMetrics["tlb"]; target: number }, daysLeft: number,
) {
  title(ws, start, name, argb);
  const h = start + 1;
  header(ws, h, [
    ["SALES PERSON", argb], ["TARGET", argb], ["W1", argb], ["W2", argb], ["W3", argb], ["W4", argb],
    ["TOTAL\nACH", argb], ["%AGE", argb], ["BTD", argb], ["DT", C.dt],
  ]);
  const first = h + 1;
  const last = first + rows.length - 1;
  const fmt = { 2: PESO, 3: PESO, 4: PESO, 5: PESO, 6: PESO, 7: PESO, 8: PCT, 9: PESO, 10: "#,##0.0" };
  const dt = (r: number, btd: number) =>
    daysLeft ? f(`I${r}/${daysLeft}`, btd / daysLeft) : null;

  rows.forEach(({ rep, m }, i) => {
    const r = first + i;
    const row = ws.getRow(r);
    const { w, target } = pick(m);
    row.getCell(1).value = label(rep);
    row.getCell(2).value = target;
    WEEKS.forEach((wk, k) => (row.getCell(3 + k).value = w[wk]));
    // TOTAL ACH is the month's distinct count, not W1+…+W4 (a product/customer counted in two weeks counts once)
    row.getCell(7).value = w.total;
    row.getCell(8).value = f(`IFERROR(G${r}/B${r},0)`, ratio(w.total, target));
    row.getCell(9).value = f(`B${r}-G${r}`, target - w.total);
    row.getCell(10).value = dt(r, target - w.total);
    styleRow(row, 1, 10, { fmt });
    fill(row.getCell(10), C.dt);
  });

  const g = last + 1;
  const row = ws.getRow(g);
  const sum = (col: string) => `SUM(${col}${first}:${col}${last})`;
  const tot = (fn: (m: RepMetrics) => number) => rows.reduce((a, x) => a + fn(x.m), 0);
  const T = tot((m) => pick(m).target);
  const A = tot((m) => pick(m).w.total);
  row.getCell(1).value = "Grand Total";
  row.getCell(2).value = f(sum("B"), T);
  WEEKS.forEach((wk, k) => {
    const col = ws.getColumn(3 + k).letter;
    row.getCell(3 + k).value = f(sum(col), tot((m) => pick(m).w[wk]));
  });
  row.getCell(7).value = f(sum("G"), A);
  row.getCell(8).value = f(`IFERROR(G${g}/B${g},0)`, ratio(A, T));
  row.getCell(9).value = f(`B${g}-G${g}`, T - A);
  row.getCell(10).value = dt(g, T - A);
  styleRow(row, 1, 10, { argb: argb, fmt });
  fill(row.getCell(10), C.dt);
  return g + 3;
}

function newBrandsSheet(wb: ExcelJS.Workbook, month: number, rows: { rep: Rep; m: RepMetrics }[]) {
  const ws = wb.addWorksheet(`${MONTH[month - 1]}_NEW BRANDS`);
  const brands = [...new Set(rows.flatMap(({ m }) => [...Object.keys(m.newBrands), ...Object.keys(m.target.newBrands)]))];
  const nb = 2 + brands.length; // last product column
  const argb = C.revenue;
  ws.mergeCells(1, 1, 1, nb + 3);
  const t = ws.getCell(1, 1);
  t.value = `NEW BRANDS (${MONTH[month - 1]})`;
  fill(t, argb);
  t.font = { name: "Times New Roman", size: 12, bold: true };
  t.alignment = { horizontal: "center" };
  header(ws, 2, [["SALES PERSON", argb], ["TARGET", argb], ...brands.map((b) => [b, argb] as [string, string]),
    ["TOTAL ACH", argb], ["%AGE", argb], ["BTD", argb]]);
  const fmt: Record<number, string> = {};
  for (let c = 2; c <= nb + 3; c++) fmt[c] = PESO;
  fmt[nb + 2] = PCT;
  const first = 3;
  const last = first + rows.length - 1;
  const L = (c: number) => ws.getColumn(c).letter;

  rows.forEach(({ rep, m }, i) => {
    const r = first + i;
    const row = ws.getRow(r);
    const target = Object.values(m.target.newBrands).reduce((a, v) => a + Number(v || 0), 0);
    const ach = brands.reduce((a, b) => a + (m.newBrands[b]?.total ?? 0), 0);
    row.getCell(1).value = label(rep);
    row.getCell(2).value = target;
    brands.forEach((b, k) => (row.getCell(3 + k).value = m.newBrands[b]?.total ?? 0));
    row.getCell(nb + 1).value = f(`SUM(C${r}:${L(nb)}${r})`, ach);
    row.getCell(nb + 2).value = f(`IFERROR(${L(nb + 1)}${r}/B${r},0)`, ratio(ach, target));
    row.getCell(nb + 3).value = f(`B${r}-${L(nb + 1)}${r}`, target - ach);
    styleRow(row, 1, nb + 3, { fmt });
  });
  const g = last + 1;
  const row = ws.getRow(g);
  row.getCell(1).value = "Grand Total";
  for (let c = 2; c <= nb + 3; c++) row.getCell(c).value = { formula: `SUM(${L(c)}${first}:${L(c)}${last})` };
  row.getCell(nb + 2).value = { formula: `IFERROR(${L(nb + 1)}${g}/B${g},0)` };
  styleRow(row, 1, nb + 3, { argb: C.total, fmt });
  ws.getColumn(1).width = 24;
  for (let c = 2; c <= nb + 3; c++) ws.getColumn(c).width = 14;
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 2 }];
}

export async function buildTstWorkbook(year: number, month: number) {
  const { reps, metrics } = await getMonthlyMetrics(year, month);
  const rows = reps.map((rep) => ({ rep, m: metrics.get(rep.id)! }));
  const daysLeft = workingDaysLeft(year, month);

  const wb = new ExcelJS.Workbook();
  wb.creator = "B2B Sales Tracker";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true; // Excel recalculates every formula when the file opens
  const ws = wb.addWorksheet(`${MON[month - 1]}_TST`);

  let r = revenueBlock(ws, 1, rows);
  r = countBlock(ws, r, "TLB", C.tlb, rows, (m) => ({ w: m.tlb, target: m.target.tlb }), daysLeft);
  r = countBlock(ws, r, "BILLING EFFICIENCY", C.billing, rows, (m) => ({ w: m.billing, target: m.target.billing }), daysLeft);
  r = countBlock(ws, r, "EFFECTIVE CALLS", C.calls, rows, (m) => ({ w: m.calls, target: m.target.calls }), daysLeft);
  ws.getCell(r, 1).value = daysLeft
    ? `DT = BTD ÷ ${daysLeft} working day(s) left this month (Mon–Sat). Exported ${new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" })}.`
    : `Exported ${new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" })}.`;
  ws.getCell(r, 1).font = { italic: true, size: 9, color: { argb: "FF666666" } };

  ws.getColumn(1).width = 24;
  for (let c = 2; c <= 28; c++) ws.getColumn(c).width = c >= 11 ? 13 : 12;
  ws.views = [{ state: "frozen", xSplit: 1 }];

  newBrandsSheet(wb, month, rows);

  const buffer = await wb.xlsx.writeBuffer();
  return { buffer, filename: `B2B_TST_${MON[month - 1]}_${year}.xlsx` };
}
