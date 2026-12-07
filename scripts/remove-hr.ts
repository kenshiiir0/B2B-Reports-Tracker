/**
 * Prepared removal of the HR role's accounts.
 *
 *   npx tsx scripts/remove-hr.ts           -> dry run: lists HR accounts and what points at them (changes nothing)
 *   npx tsx scripts/remove-hr.ts --apply   -> deletes the HR accounts
 *
 * Targets an HR user edited keep their values; only "last edited by" is cleared.
 * Remove the HR people from scripts/people.local.json too, or `npm run db:seed` re-creates them.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { eq, inArray, sql } from "drizzle-orm";
import { db, s } from "../src/db";

const apply = process.argv.includes("--apply");

async function main() {
  const hr = await db().select({ id: s.users.id, name: s.users.shortName }).from(s.users).where(eq(s.users.role, "hr"));
  if (hr.length === 0) { console.log("No HR accounts in the database."); return; }
  const ids = hr.map((u) => u.id);

  const count = async (table: any, col: any) =>
    Number((await db().select({ n: sql<number>`count(*)` }).from(table).where(inArray(col, ids)))[0].n);
  const linked = {
    "targets last edited by HR": await count(s.targets, s.targets.updatedBy),
    "targets owned by HR": await count(s.targets, s.targets.userId),
    "commitments": await count(s.commitments, s.commitments.userId),
    "call logs": await count(s.callLogs, s.callLogs.userId),
    "Zoho aliases": await count(s.userAliases, s.userAliases.userId),
    "invoices": await count(s.invoices, s.invoices.userId),
    "Zoho syncs started": await count(s.syncLogs, s.syncLogs.triggeredBy),
  };

  console.log(`HR accounts (${hr.length}): ${hr.map((u) => `#${u.id} ${u.name}`).join(", ")}`);
  for (const [k, v] of Object.entries(linked)) console.log(`  ${k}: ${v}`);

  if (!apply) { console.log("\nDry run. Nothing changed. Re-run with --apply to delete."); return; }

  await db().batch([
    db().update(s.targets).set({ updatedBy: null }).where(inArray(s.targets.updatedBy, ids)),
    db().delete(s.users).where(inArray(s.users.id, ids)),
  ]);
  console.log(`\nDeleted ${hr.length} HR account(s). Restart or wait 5 min for the app's cache to refresh.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
