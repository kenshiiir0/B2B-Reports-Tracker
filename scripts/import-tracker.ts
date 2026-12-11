/**
 * Load the real data from the team's Excel files, replacing the demo/test rows.
 *
 *   npx tsx scripts/import-tracker.ts                 dry run: prints what would change
 *   npx tsx scripts/import-tracker.ts --apply         writes it
 *
 * Options: --tracker <xlsx>  (default: Downloads/B2B SALES TRACKER (2).xlsx)
 *          --gform <xlsx>    (default: Downloads/Sales(Gform).xlsx)
 *          --months NOV,DEC  (TST sheets to read targets + weekly CMT from)
 *          --calls-only      only step 3: replace the Google Form calls (targets, CMT, demo rows untouched).
 *                            The live form sheet "Sales FMS" downloaded as xlsx has the same columns.
 *
 * What it does (safe to re-run; each part replaces what it loaded before):
 * 1. Deletes the demo seeder's rows: calls tagged "[demo]", DEMO- customers, the demo sync log.
 * 2. Targets (Values, TLB, Billing, Calls) and weekly CMT from each <MON>_TST sheet,
 *    New Brands targets from <MONTH>_NEW BRANDS (top table, per product, summed per brand).
 *    Replaces all targets and commitments for those months.
 * 3. Calls from the Google Form (outcome "Logged via Google Form"), linked to a Zoho customer when
 *    the name matches. Replaces the Google Form calls loaded before; calls logged in the app stay.
 * Sheet rows and form emails for people without an app account are skipped and listed.
 *
 * Name/email differences live in scripts/people.local.json (git-ignored), as
 *   "sheetNames": { "<name in the sheet>": "<shortName>" }, "formEmails": { "<form email>": "<shortName>" }
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import ExcelJS from "exceljs";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { db, s } from "../src/db";
import { NEW_BRANDS, CALLS_TARGET_PER_MONTH } from "../src/lib/config";
import { quarterOf, weekBucketForDate } from "../src/lib/period";
import { brandFor } from "../src/lib/sync";

export const GFORM_OUTCOME = "Logged via Google Form";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : def;
};
const APPLY = process.argv.includes("--apply");
const CALLS_ONLY = process.argv.includes("--calls-only");
const DL = join(homedir(), "Downloads");
const TRACKER = arg("--tracker", join(DL, "B2B SALES TRACKER (2).xlsx"));
const GFORM = arg("--gform", join(DL, "Sales(Gform).xlsx"));
const MONTHS = arg("--months", "NOV,DEC").split(",");
const YEAR = Number(arg("--year", "2026"));

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_NAME = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

type Cell = ExcelJS.CellValue;
const val = (v: Cell): unknown => {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return v.result;
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return v.text;
    if ("error" in v) return null;
  }
  return v;
};
const num = (v: Cell) => {
  const x = val(v);
  return typeof x === "number" && isFinite(x) ? x : 0;
};
const text = (v: Cell) => String(val(v) ?? "").replace(/\s+/g, " ").trim();

async function main() {
  const d = db();
  const users = await d.select().from(s.users);
  // Who counts as a rep is users.is_rep (an admin who also sells counts as a rep).
  const reps = users.filter((u) => u.isRep);

  // Sheet names → app rep. Matches on the short name; other spellings come from people.local.json.
  const localFile = join(__dirname, "people.local.json");
  const local = existsSync(localFile) ? JSON.parse(readFileSync(localFile, "utf8")) : {};
  const lower = (o: Record<string, string> = {}) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim().toLowerCase(), v.trim().toLowerCase()]));
  const SHEET_ALIASES = lower(local.sheetNames);
  const FORM_EMAILS = lower(local.formEmails);
  const repFor = (sheetName: string) => {
    let k = sheetName.replace(/^b2b\s*\|/i, "").trim().toLowerCase();
    k = SHEET_ALIASES[k] ?? k;
    return reps.find((u) => u.shortName.toLowerCase() === k);
  };
  const skipped = new Set<string>();

  // ---------- 2. targets + weekly CMT ----------
  const wb = new ExcelJS.Workbook();
  if (!CALLS_ONLY) await wb.xlsx.readFile(TRACKER);

  type T = { values: number; tlb: number; billing: number; calls: number; nb: Record<string, number>; cmt: number[] };
  const plan = new Map<string, Map<number, T>>(); // "YYYY-MM" → userId → T

  for (const mon of CALLS_ONLY ? [] : MONTHS) {
    const month = MON.indexOf(mon.toUpperCase()) + 1;
    const ws = wb.getWorksheet(`${mon.toUpperCase()}_TST`);
    if (!ws || !month) throw new Error(`Sheet ${mon}_TST not found in ${TRACKER}`);
    const per = new Map<number, T>();
    const get = (id: number) => {
      if (!per.has(id)) per.set(id, { values: 0, tlb: 0, billing: 0, calls: 0, nb: {}, cmt: [0, 0, 0, 0] });
      return per.get(id)!;
    };

    // Each section: a title row in column A, a header row, rep rows, then "Grand Total".
    const sections: Record<string, keyof Pick<T, "values" | "tlb" | "billing" | "calls">> = {
      VALUES: "values", REVENUE: "values", TLB: "tlb", "BILLING EFFICIENCY": "billing", "EFFECTIVE CALLS": "calls",
    };
    for (let r = 1; r <= ws.rowCount; r++) {
      const key = sections[text(ws.getRow(r).getCell(1).value).toUpperCase()];
      if (!key) continue;
      const hdr = ws.getRow(r + 1);
      const cmtCols: number[] = [];
      if (key === "values") {
        // Weekly CMT columns: "1st WEEK CMT", "2nd WEEK CMT", "W3 CMT", "4th WEEK CMT"
        hdr.eachCell((c, col) => {
          const h = text(c.value).toUpperCase();
          if (/^(1ST WEEK|2ND WEEK|W3|3RD WEEK|4TH WEEK) CMT$/.test(h)) cmtCols.push(col);
        });
      }
      for (let rr = r + 2; rr <= ws.rowCount; rr++) {
        const row = ws.getRow(rr);
        const name = text(row.getCell(1).value);
        if (!name || /grand total/i.test(name)) break;
        const u = repFor(name);
        if (!u) { skipped.add(`${name} (${mon}_TST)`); continue; }
        const t = get(u.id);
        t[key] = Math.round(num(row.getCell(2).value) * 100) / 100;
        if (key === "values" && cmtCols.length === 4) t.cmt = cmtCols.map((c) => num(row.getCell(c).value));
      }
    }

    // New Brands targets: top table of <MONTH>_NEW BRANDS, product columns summed per brand.
    const nbs = wb.getWorksheet(`${MONTH_NAME[month - 1]}_NEW BRANDS`);
    if (nbs) {
      const hdr = nbs.getRow(2);
      const brandCols: [number, string][] = [];
      hdr.eachCell((c, col) => {
        const b = col > 1 ? brandFor(text(c.value)) : null;
        if (b) brandCols.push([col, b]);
      });
      for (let rr = 3; rr <= nbs.rowCount; rr++) {
        const name = text(nbs.getRow(rr).getCell(1).value);
        if (!name || /grand total/i.test(name)) break;
        const u = repFor(name);
        if (!u) { skipped.add(`${name} (${MONTH_NAME[month - 1]}_NEW BRANDS)`); continue; }
        const nb: Record<string, number> = {};
        for (const [col, b] of brandCols) nb[b] = (nb[b] ?? 0) + num(nbs.getRow(rr).getCell(col).value);
        get(u.id).nb = nb;
      }
    }
    plan.set(`${YEAR}-${month}`, per);
  }

  // ---------- 3. Google Form calls ----------
  const gwb = new ExcelJS.Workbook();
  await gwb.xlsx.readFile(GFORM);
  const gws = gwb.worksheets[0];
  const byEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const customers = await d.select({ id: s.customers.customerId, name: s.customers.customerName }).from(s.customers);
  const custByName = new Map(customers.filter((c) => !c.id.startsWith("DEMO-")).map((c) => [c.name.trim().toLowerCase(), c.id]));

  const calls: (typeof s.callLogs.$inferInsert)[] = [];
  const unknownEmails = new Map<string, number>();
  gws.eachRow((row, i) => {
    if (i === 1) return;
    const ts = val(row.getCell(1).value);
    const email = text(row.getCell(2).value).toLowerCase();
    const hospital = text(row.getCell(3).value);
    if (!(ts instanceof Date) || !hospital) return;
    const alias = FORM_EMAILS[email];
    const u = alias ? reps.find((r) => r.shortName.toLowerCase() === alias) : byEmail.get(email);
    if (!u || !u.isRep) { unknownEmails.set(email, (unknownEmails.get(email) ?? 0) + 1); return; }
    // Excel stores Manila wall-clock time; exceljs reads it as UTC.
    const manilaIso = ts.toISOString().slice(0, 10);
    calls.push({
      loggedAt: new Date(ts.getTime() - 8 * 3600_000),
      weekBucket: weekBucketForDate(manilaIso),
      userId: u.id,
      customerId: custByName.get(hospital.toLowerCase()) ?? null,
      hospitalName: hospital,
      outcome: GFORM_OUTCOME,
      remarks: text(row.getCell(4).value) || null,
    });
  });

  // ---------- report ----------
  const name = (id: number) => users.find((u) => u.id === id)?.shortName ?? `#${id}`;
  const peso = (n: number) => Math.round(n).toLocaleString("en-PH");
  for (const [ym, per] of plan) {
    console.log(`\n${ym} targets  (Values · TLB · Billing · Calls · New Brands total · CMT W1/W2/W3/W4)`);
    for (const [id, t] of per) {
      const nbTotal = Object.values(t.nb).reduce((a, b) => a + b, 0);
      console.log(`  ${name(id).padEnd(8)} ${peso(t.values).padStart(10)} · ${t.tlb} · ${t.billing} · ${t.calls} · ${nbTotal ? peso(nbTotal) : "-"} · ${t.cmt.map(peso).join(" / ")}`);
    }
  }
  const byRepMonth = new Map<string, number>();
  for (const c of calls) {
    const k = `${name(c.userId)} ${c.loggedAt!.toISOString().slice(0, 7)}`;
    byRepMonth.set(k, (byRepMonth.get(k) ?? 0) + 1);
  }
  console.log(`\nGoogle Form calls: ${calls.length} (${calls.filter((c) => c.customerId).length} linked to a Zoho customer)`);
  console.log(" ", [...byRepMonth].sort().map(([k, n]) => `${k}: ${n}`).join(" | "));
  if (unknownEmails.size) console.log("  skipped (no rep account):", [...unknownEmails].map(([e, n]) => `${e} ×${n}`).join(", "));
  if (skipped.size) console.log("Sheet rows skipped (no rep account):", [...skipped].join(", "));

  const demo = {
    calls: (await d.select({ n: sql<number>`count(*)::int` }).from(s.callLogs).where(like(s.callLogs.remarks, "[demo]%")))[0].n,
    customers: (await d.select({ n: sql<number>`count(*)::int` }).from(s.customers).where(like(s.customers.customerId, "DEMO-%")))[0].n,
  };
  console.log(`\nDemo rows to delete: ${demo.calls} calls, ${demo.customers} customers, demo sync log, and all targets/CMT of ${[...plan.keys()].join(", ")}.`);

  if (!APPLY) { console.log("\nDry run. Add --apply to write."); return; }

  // ---------- apply ----------
  if (!CALLS_ONLY) await applyTargets();
  await d.delete(s.callLogs).where(eq(s.callLogs.outcome, GFORM_OUTCOME));
  for (let i = 0; i < calls.length; i += 500) await d.insert(s.callLogs).values(calls.slice(i, i + 500));

  const left = await d.select({ n: sql<number>`count(*)::int` }).from(s.callLogs).where(inArray(s.callLogs.outcome, [GFORM_OUTCOME]));
  console.log(`\nApplied. Google Form calls in the database: ${left[0].n}.`);

  async function applyTargets() {
  await d.delete(s.callLogs).where(like(s.callLogs.remarks, "[demo]%"));
  await d.delete(s.customers).where(like(s.customers.customerId, "DEMO-%"));
  await d.delete(s.syncLogs).where(eq(s.syncLogs.errorMessage, "Demo data (not from Zoho)"));

  const admin = users.find((u) => u.role === "admin");
  for (const [ym, per] of plan) {
    const [year, month] = ym.split("-").map(Number);
    await d.delete(s.targets).where(and(eq(s.targets.year, year), eq(s.targets.month, month)));
    await d.delete(s.commitments).where(and(eq(s.commitments.year, year), eq(s.commitments.month, month)));
    for (const [userId, t] of per) {
      await d.insert(s.targets).values({
        userId, year, quarter: quarterOf(month), month,
        valuesTarget: String(t.values), tlbTarget: Math.round(t.tlb), billingEffTarget: Math.round(t.billing),
        callsTarget: CALLS_TARGET_PER_MONTH, // fixed per rep; the sheet showed 360 in DEC_TST
        newBrandsTargets: Object.fromEntries(NEW_BRANDS.filter((b) => t.nb[b]).map((b) => [b, t.nb[b]])),
        updatedBy: admin?.id ?? null,
      });
      const weeks = ["W1", "W2", "W3", "W4"] as const;
      const rows = weeks.map((w, i) => ({ userId, year, month, weekBucket: w, amount: String(t.cmt[i]) })).filter((r) => Number(r.amount));
      if (rows.length) await d.insert(s.commitments).values(rows);
    }
  }
  }
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
