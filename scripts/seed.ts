/**
 * npm run db:seed        -> accounts + Zoho aliases from scripts/people.local.json
 * npm run db:seed -- --reset-passwords -> also set every account's password to SEED_PASSWORD
 *
 * Safe to re-run: users/aliases are upserted. Real targets, CMT and calls come from
 * scripts/import-tracker.ts; invoices from the Zoho sync.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import bcrypt from "bcryptjs";
import { eq, inArray } from "drizzle-orm";
import { db, s } from "../src/db";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// The people list lives in scripts/people.local.json (real team, ignored by git).
// Without it, scripts/people.example.json (placeholders) is used.
// shortName = the name the team uses; fullName = HR file name; zoho = exact Zoho Books "Sales Person" value;
// was = the account's previous email, so re-seeding renames the account instead of creating a duplicate.
type Person = {
  shortName: string; fullName: string; role: "rep" | "admin" | "superadmin"; zoho: string | null; email: string; was?: string;
};
const peopleFile = existsSync(join(__dirname, "people.local.json")) ? "people.local.json" : "people.example.json";
const PEOPLE: Person[] = JSON.parse(readFileSync(join(__dirname, peopleFile), "utf8")).people;

async function main() {
  const d = db();
  const password = process.env.SEED_PASSWORD || "ChangeMe123!";
  const hash = await bcrypt.hash(password, 10);
  // Existing accounts keep their password unless --reset-passwords is given.
  const resetPasswords = process.argv.includes("--reset-passwords");

  for (const p of PEOPLE) {
    const fields = { fullName: p.fullName, shortName: p.shortName, email: p.email, role: p.role, zohoSalespersonName: p.zoho };
    const [existing] = await d.select({ id: s.users.id }).from(s.users)
      .where(inArray(s.users.email, [p.email, ...(p.was ? [p.was] : [])])).limit(1);
    if (existing) {
      await d.update(s.users)
        .set({ ...fields, ...(resetPasswords ? { passwordHash: hash } : {}) })
        .where(eq(s.users.id, existing.id));
    } else {
      await d.insert(s.users).values({ ...fields, passwordHash: hash });
    }
  }
  const users = await d.select().from(s.users);
  const byShort = new Map(users.map((u) => [u.shortName, u]));

  // Zoho "Sales Person" -> rep mapping (more can be added later in Admin > Settings)
  const withZoho = PEOPLE.filter((p) => p.zoho);
  for (const p of withZoho) {
    const u = byShort.get(p.shortName);
    if (!u) continue;
    await d.insert(s.userAliases).values({ zohoName: p.zoho!, userId: u.id })
      .onConflictDoUpdate({ target: s.userAliases.zohoName, set: { userId: u.id } });
  }
  console.log(`Seeded ${PEOPLE.length} users from ${peopleFile}${resetPasswords ? " (passwords reset)" : ""} and ${withZoho.length} Zoho aliases.`);

}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
