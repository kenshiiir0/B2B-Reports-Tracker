/**
 * Back-fill from Zoho Books without the Vercel time limit.
 *   npm run sync -- 2026-11            (one month)
 *   npm run sync -- 2026-09 2026-11    (range of months)
 *   npm run sync -- 2026-11 --full     (re-fetch every invoice, e.g. after a cleanup rule changed)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { monthRange } from "../src/lib/period";
import { syncZohoInvoices } from "../src/lib/sync";

async function main() {
  const args = process.argv.slice(2);
  const full = args.includes("--full");
  const [from, to = from] = args.filter((a) => a !== "--full");
  if (!from?.match(/^\d{4}-\d{2}$/)) throw new Error("Usage: npm run sync -- YYYY-MM [YYYY-MM]");
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  const start = monthRange(fy, fm).start;
  const end = monthRange(ty, tm).end;
  console.log(`Syncing Zoho invoices ${start} → ${end}${full ? " (full)" : ""} ...`);
  const r = await syncZohoInvoices({ start, end, triggeredBy: null, mode: "cli", full });
  console.log(r);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
