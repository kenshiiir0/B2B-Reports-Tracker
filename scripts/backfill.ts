/**
 * Load history from Zoho Books month by month (newest first), with a live progress bar on the Overview.
 *   npm run backfill -- 2025-01 2026-10                 B2B invoices only (other departments stay as they are)
 *   npm run backfill -- 2025-01 2026-10 --company 4000  also open up to 4,000 other-department invoices
 *
 * Zoho Books allows ~10,000 API calls a day for the whole organization (shared with Inventory/Expense).
 * The load watches Zoho's remaining count and stops while RESERVE calls are still left; it resets at
 * midnight Manila. Safe to run again: stored, unchanged invoices are skipped.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { eq } from "drizzle-orm";
import { db, s } from "../src/db";
import { monthRange } from "../src/lib/period";
import { syncZohoInvoices } from "../src/lib/sync";
import { setDailyCallFloor, ZohoBudgetError, zohoCallsRemaining } from "../src/lib/zoho";

/** Calls always left for the organization's other Zoho systems; the load stops at this point. */
const RESERVE = 3000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

async function main() {
  const args = process.argv.slice(2);
  const ci = args.indexOf("--company");
  let companyBudget = ci >= 0 ? Number(args[ci + 1]) : 0;
  const [from, to = from] = args.filter((a, i) => !a.startsWith("--") && !(ci >= 0 && i === ci + 1));
  if (!from?.match(/^\d{4}-\d{2}$/) || !to.match(/^\d{4}-\d{2}$/)) throw new Error("Usage: npm run backfill -- YYYY-MM YYYY-MM [--company N]");

  const months: { y: number; m: number }[] = [];
  for (let [y, m] = from.split("-").map(Number); y * 12 + m <= Number(to.slice(0, 4)) * 12 + Number(to.slice(5)); m === 12 ? (y++, m = 1) : m++) months.push({ y, m });
  months.reverse(); // newest first: the most useful months are ready soonest

  setDailyCallFloor(RESERVE);
  const d = db();
  const [log] = await d.insert(s.syncLogs).values({
    mode: "backfill", status: "running",
    rangeStart: monthRange(months.at(-1)!.y, months.at(-1)!.m).start, rangeEnd: monthRange(months[0].y, months[0].m).end,
    progressPct: 0, progressLabel: "Starting…", progressAt: new Date(),
  }).returning({ id: s.syncLogs.id });

  let lastWrite = 0;
  const save = async (pct: number, label: string, force = false) => {
    if (!force && Date.now() - lastWrite < 2000) return;
    lastWrite = Date.now();
    await d.update(s.syncLogs).set({ progressPct: pct, progressLabel: label, progressAt: new Date() }).where(eq(s.syncLogs.id, log.id));
  };
  // Keeps the panel alive during long silent steps (listing a month).
  const heartbeat = setInterval(() => void d.update(s.syncLogs).set({ progressAt: new Date() }).where(eq(s.syncLogs.id, log.id)), 60_000);

  const tot = { fetched: 0, upserted: 0, company: 0, pending: 0 };
  try {
    for (const [k, { y, m }] of months.entries()) {
      const name = `${MONTHS[m - 1]} ${y}`;
      const base = (k / months.length) * 100;
      const { start, end } = monthRange(y, m);
      const r = await syncZohoInvoices({
        start, end, triggeredBy: null, mode: "backfill", companyLimit: companyBudget,
        onProgress: (p, label) => {
          const pct = Math.min(99, Math.floor(base + (p / 100) * (100 / months.length)));
          process.stdout.write(`\r${String(pct).padStart(3)}%  ${name} (${k + 1} of ${months.length}): ${label}`.padEnd(100));
          void save(pct, `${name} (${k + 1} of ${months.length}): ${label}`);
        },
      });
      companyBudget = Math.max(0, companyBudget - r.company.updated);
      tot.fetched += r.fetched; tot.upserted += r.upserted; tot.company += r.company.updated; tot.pending += r.company.pending;
      console.log(`\n${name}: ${r.upserted} B2B saved, ${r.unchanged} already stored, company ${r.company.updated} saved / ${r.company.pending} left`);
    }
    const done = `Done: ${tot.upserted} B2B invoice(s) saved from ${months.length} month(s)` +
      (tot.pending ? `; ${tot.pending} other-department invoice(s) left for a later run.` : ".");
    await d.update(s.syncLogs).set({
      status: "success", invoicesFetched: tot.fetched, invoicesUpserted: tot.upserted, progressPct: 100, progressLabel: done, progressAt: new Date(),
    }).where(eq(s.syncLogs.id, log.id));
    console.log(`\n${done}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const limit = e instanceof ZohoBudgetError || /limit|exceed|429/i.test(msg);
    const text = limit
      ? `Paused to keep ${zohoCallsRemaining() ?? 0} of Zoho's daily calls for other systems. It continues on the next run.`
      : `Stopped: ${msg}. Run it again; it continues where it stopped.`;
    await d.update(s.syncLogs).set({ status: "error", errorMessage: msg, progressLabel: text, progressAt: new Date() }).where(eq(s.syncLogs.id, log.id));
    throw e;
  } finally {
    clearInterval(heartbeat);
  }
}

main().then(() => process.exit(0), (e) => { console.error("\n", e); process.exit(1); });
