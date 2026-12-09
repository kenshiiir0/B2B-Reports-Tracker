/**
 * Gives accounts a new temporary password each (they can change it on My profile (click their name in the sidebar)).
 *
 *   npx tsx scripts/reset-passwords.ts                  -> dry run: lists the active accounts that would be reset
 *   npx tsx scripts/reset-passwords.ts --apply          -> resets every active account (yours too!)
 *   npx tsx scripts/reset-passwords.ts --apply --user 3,7  -> resets only these user ids
 *
 * The passwords are written to scripts/passwords.local.json (git-ignored, never committed). Hand each person
 * their own line privately, then delete the file. Resetting also clears any wrong-password lock.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, inArray } from "drizzle-orm";
import { db, s } from "../src/db";

const OUT = "scripts/passwords.local.json";
const apply = process.argv.includes("--apply");
const userArg = process.argv[process.argv.indexOf("--user") + 1];
const only = process.argv.includes("--user") ? (userArg ?? "").split(",").map(Number).filter(Boolean) : null;

// no 0/O, 1/l/I: easy to read out or type from a phone
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const tempPassword = () =>
  Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")).join("-");

type Entry = { id: number; shortName: string; email: string; role: string; tempPassword: string; issuedAt: string };

async function main() {
  const where = only ? and(eq(s.users.isActive, true), inArray(s.users.id, only)) : eq(s.users.isActive, true);
  const people = await db()
    .select({ id: s.users.id, shortName: s.users.shortName, email: s.users.email, role: s.users.role })
    .from(s.users).where(where).orderBy(s.users.id);
  if (people.length === 0) { console.log("No matching active accounts."); return; }

  if (!apply) {
    console.log(`Would reset ${people.length} account(s):`);
    for (const p of people) console.log(`  #${p.id} ${p.shortName} (${p.role})`);
    console.log("\nDry run. Nothing changed. Re-run with --apply to reset.");
    return;
  }

  const issuedAt = new Date().toISOString();
  const fresh: Entry[] = [];
  for (const p of people) {
    const pw = tempPassword();
    await db()
      .update(s.users)
      .set({ passwordHash: await bcrypt.hash(pw, 12), mustChangePassword: true, failedLogins: 0, lockedUntil: null })
      .where(eq(s.users.id, p.id));
    fresh.push({ ...p, tempPassword: pw, issuedAt });
  }

  // keep earlier entries for people not reset this time
  const old: Entry[] = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).accounts ?? [] : [];
  const accounts = [...old.filter((o) => !fresh.some((f) => f.id === o.id)), ...fresh].sort((a, b) => a.id - b.id);
  writeFileSync(OUT, JSON.stringify({
    _note: "Temporary passwords. Private: give each person only their own line, then delete this file. Each can change it on My profile (click their name in the sidebar).",
    accounts,
  }, null, 2) + "\n");
  console.log(`Reset ${fresh.length} account(s). Passwords written to ${OUT} (git-ignored).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
