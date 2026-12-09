/**
 * Creates the first super admin (or turns an existing account into one), with a temporary password.
 * After that, more accounts are made in the app: Setup → Manage Accounts.
 *
 *   npx tsx scripts/create-superadmin.ts --email it@company.com --name "Full Name" [--short "IT"]
 *
 * Nothing personal goes into the repo: the email is given on the command line and the temporary password is
 * written to scripts/passwords.local.json (git-ignored). Hand it over privately, then delete that file.
 * The person can change it on My profile (click their name in the sidebar).
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, s } from "../src/db";
import { tempPassword } from "../src/lib/temp-password";

const OUT = "scripts/passwords.local.json";
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]?.trim() : undefined;
};

async function main() {
  const email = arg("email")?.toLowerCase();
  const fullName = arg("name");
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Give --email you@company.com');

  const password = tempPassword();
  const passwordHash = await bcrypt.hash(password, 12);
  const [existing] = await db().select().from(s.users).where(eq(s.users.email, email)).limit(1);

  let id: number;
  if (existing) {
    await db().update(s.users)
      .set({ role: "superadmin", isActive: true, passwordHash, mustChangePassword: true, failedLogins: 0, lockedUntil: null })
      .where(eq(s.users.id, existing.id));
    id = existing.id;
    console.log(`#${id} ${existing.shortName} is now a super admin (was ${existing.role}).`);
  } else {
    if (!fullName) throw new Error('New account: also give --name "Full Name"');
    const [u] = await db().insert(s.users).values({
      email, fullName, shortName: arg("short") || fullName.split(/\s+/)[0],
      role: "superadmin", passwordHash, mustChangePassword: true,
    }).returning({ id: s.users.id });
    id = u.id;
    console.log(`Created super admin #${id}.`);
  }

  type Entry = { id: number; email: string; role: string; tempPassword: string; issuedAt: string };
  const old: Entry[] = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).accounts ?? [] : [];
  const accounts = [...old.filter((o) => o.id !== id), { id, email, role: "superadmin", tempPassword: password, issuedAt: new Date().toISOString() }]
    .sort((a, b) => a.id - b.id);
  writeFileSync(OUT, JSON.stringify({
    _note: "Temporary passwords. Private: give each person only their own line, then delete this file. Each can change it on My profile (click their name in the sidebar).",
    accounts,
  }, null, 2) + "\n");
  console.log(`Temporary password written to ${OUT} (git-ignored).`);
}

main().then(() => process.exit(0), (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
