/**
 * npm run db:seed        -> accounts + Zoho aliases from scripts/people.local.json
 * npm run db:seed -- --reset-passwords -> also set every account's password to SEED_PASSWORD
 * npm run db:seed:demo   -> also fake customers, invoices, calls, targets for this month and last month
 *
 * Safe to re-run: users/aliases are upserted; demo rows use ids starting with "DEMO-" and are replaced.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import bcrypt from "bcryptjs";
import { eq, inArray, like, sql } from "drizzle-orm";
import { db, s } from "../src/db";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NEW_BRANDS, UNSUCCESSFUL_OUTCOMES } from "../src/lib/config";
import { monthRange, nowInManila, pad, quarterOf, weekBucketForDay } from "../src/lib/period";
import { callOutcomes } from "../src/db/schema";

// The people list lives in scripts/people.local.json (real team, ignored by git).
// Without it, scripts/people.example.json (placeholders) is used.
// shortName = the name the team uses; fullName = HR file name; zoho = exact Zoho Books "Sales Person" value;
// was = the account's previous email, so re-seeding renames the account instead of creating a duplicate.
type Person = {
  shortName: string; fullName: string; role: "rep" | "hr" | "admin"; zoho: string | null; email: string; was?: string;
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

  if (process.argv.includes("--demo")) await seedDemo(byShort);
}

async function seedDemo(byShort: Map<string, typeof s.users.$inferSelect>) {
  const d = db();
  const reps = [...byShort.values()].filter((u) => u.role === "rep");
  const admin = [...byShort.values()].find((u) => u.role === "admin")!;

  // wipe previous demo data
  await d.delete(s.invoices).where(like(s.invoices.invoiceId, "DEMO-%"));
  await d.delete(s.callLogs).where(sql`${s.callLogs.remarks} like '[demo]%'`);
  await d.delete(s.customers).where(like(s.customers.customerId, "DEMO-%"));

  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];

  const cities = ["Quezon City", "Makati", "Pasig", "Cebu City", "Davao City", "Iloilo City", "Baguio"];
  const customers = Array.from({ length: 40 }, (_, i) => ({
    customerId: `DEMO-C${pad(i + 1)}`,
    customerName: `Demo ${["General", "Medical", "Doctors", "Community", "Regional"][i % 5]} Hospital ${i + 1}`,
    city: pick(cities),
    assignedUserId: reps[i % reps.length].id,
  }));
  await d.insert(s.customers).values(customers);

  const products = [
    ...NEW_BRANDS.map((b) => ({ name: `${b} 500mg vial`, price: 450 + Math.round(rand() * 1500) })),
    ...["Ceftriaxone 1g", "Omeprazole 40mg IV", "Paracetamol 1g IV", "Metronidazole 500mg", "Ketorolac 30mg",
        "Ampicillin 1g", "Tranexamic Acid 500mg", "Ondansetron 4mg"].map((n) => ({ name: n, price: 80 + Math.round(rand() * 600) })),
  ];

  const { year, month, day: today } = nowInManila();
  const periods = [
    { year: month === 1 ? year - 1 : year, month: month === 1 ? 12 : month - 1, maxDay: 31 },
    { year, month, maxDay: today },
  ];

  let invNo = 1;
  for (const per of periods) {
    const lastDay = Number(monthRange(per.year, per.month).end.slice(8));
    for (const rep of reps) {
      // targets
      const valuesTarget = 800_000 + Math.round(rand() * 6) * 100_000;
      await d.insert(s.targets).values({
        userId: rep.id, year: per.year, quarter: quarterOf(per.month), month: per.month,
        valuesTarget: String(valuesTarget), tlbTarget: 120, billingEffTarget: 15, callsTarget: 200,
        newBrandsTargets: Object.fromEntries(NEW_BRANDS.map((b) => [b, 30_000])), updatedBy: admin.id,
      }).onConflictDoNothing();

      // commitments
      for (const w of ["W1", "W2", "W3", "W4"] as const) {
        await d.insert(s.commitments).values({
          userId: rep.id, year: per.year, month: per.month, weekBucket: w, amount: String(Math.round(valuesTarget / 4 / 1000) * 1000),
        }).onConflictDoNothing();
      }

      // invoices
      const nInv = 10 + Math.floor(rand() * 14);
      for (let k = 0; k < nInv; k++) {
        const dayN = 1 + Math.floor(rand() * Math.min(per.maxDay, lastDay));
        const date = `${per.year}-${pad(per.month)}-${pad(dayN)}`;
        const cust = pick(customers.filter((c) => c.assignedUserId === rep.id).concat(customers.slice(0, 3)));
        const lines = Array.from({ length: 1 + Math.floor(rand() * 5) }, () => {
          const p = pick(products);
          const qty = 5 + Math.floor(rand() * 60);
          return { p, qty, total: qty * p.price };
        });
        const subtotal = lines.reduce((a, l) => a + l.total, 0);
        const invoiceId = `DEMO-${invNo++}`;
        const status = pick(["paid", "sent", "overdue", "partially_paid"]);
        await d.insert(s.invoices).values({
          invoiceId, invoiceNumber: `INV-DEMO-${pad(invNo)}`, invoiceDate: date, weekBucket: weekBucketForDay(dayN),
          status, customerId: cust.customerId, customerName: cust.customerName, userId: rep.id,
          salespersonRaw: rep.zohoSalespersonName, subtotal: String(subtotal), total: String(Math.round(subtotal * 1.12)),
          balance: status === "paid" ? "0" : String(Math.round(subtotal * 1.12)), lastModifiedTime: new Date(),
        });
        await d.insert(s.invoiceItems).values(lines.map((l) => ({
          invoiceId, itemName: l.p.name, sku: l.p.name.split(" ")[0].toUpperCase(),
          brand: NEW_BRANDS.find((b) => l.p.name.startsWith(b)) ?? null,
          quantity: String(l.qty), itemPrice: String(l.p.price), itemTotal: String(l.total),
        })));
      }

      // calls
      const nCalls = 40 + Math.floor(rand() * 40);
      const callRows = Array.from({ length: nCalls }, () => {
        const dayN = 1 + Math.floor(rand() * Math.min(per.maxDay, lastDay));
        const cust = pick(customers);
        const outcome = rand() < 0.25 ? UNSUCCESSFUL_OUTCOMES[0] : pick(callOutcomes);
        return {
          loggedAt: new Date(`${per.year}-${pad(per.month)}-${pad(dayN)}T10:00:00+08:00`),
          weekBucket: weekBucketForDay(dayN), userId: rep.id, customerId: cust.customerId,
          hospitalName: cust.customerName, outcome, remarks: `[demo] Spoke with pharmacy re: ${pick(products).name}`,
        };
      });
      await d.insert(s.callLogs).values(callRows);
    }
  }

  await d.insert(s.syncLogs).values({
    triggeredBy: admin.id, mode: "manual", status: "success", invoicesFetched: invNo - 1,
    invoicesUpserted: invNo - 1, invoicesSkipped: 0, errorMessage: "Demo data (not from Zoho)",
  });
  console.log(`Demo data: ${customers.length} customers, ${invNo - 1} invoices, calls + targets for 2 months.`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
