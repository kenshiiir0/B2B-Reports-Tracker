"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import { callOutcomes } from "@/db/schema";
import { NEW_BRANDS } from "@/lib/config";
import { nowInManila, quarterOf, weekBucketForDay, WEEKS } from "@/lib/period";
import { requireRole } from "@/lib/rbac";
import { setSetting, SETTING_KEYS } from "@/lib/settings";
import { reassignByAlias } from "@/lib/sync";

const money = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[₱,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

// ---------- Rep: log a call ----------
const callSchema = z.object({
  customerId: z.string().optional(),
  hospitalName: z.string().trim().optional(),
  outcome: z.enum(callOutcomes),
  remarks: z.string().trim().max(4000).optional(),
});

export async function logCall(formData: FormData) {
  const user = await requireRole("rep");
  const data = callSchema.parse({
    customerId: formData.get("customerId") || undefined,
    hospitalName: formData.get("hospitalName") || undefined,
    outcome: formData.get("outcome"),
    remarks: formData.get("remarks") || undefined,
  });

  let customerId: string | null = null;
  let hospitalName = data.hospitalName ?? "";
  if (data.customerId && data.customerId !== "__new") {
    const [c] = await db().select().from(s.customers).where(eq(s.customers.customerId, data.customerId)).limit(1);
    if (!c) throw new Error("Unknown customer");
    customerId = c.customerId;
    hospitalName = c.customerName;
  }
  if (!hospitalName) throw new Error("Pick a hospital or type the name of an unlisted one.");

  // user, timestamp and week bucket are always server-side — never from the form
  await db().insert(s.callLogs).values({
    userId: user.id,
    weekBucket: weekBucketForDay(nowInManila().day),
    customerId,
    hospitalName,
    outcome: data.outcome,
    remarks: data.remarks ?? null,
  });
  revalidatePath("/calls");
  revalidatePath("/me");
  redirect("/calls?logged=1");
}

// ---------- Rep: weekly commitments ----------
export async function saveCommitments(formData: FormData) {
  const user = await requireRole("rep");
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  if (!year || month < 1 || month > 12) throw new Error("Bad period");
  for (const w of WEEKS) {
    const amount = String(money(formData.get(w)));
    await db().insert(s.commitments)
      .values({ userId: user.id, year, month, weekBucket: w, amount })
      .onConflictDoUpdate({
        target: [s.commitments.userId, s.commitments.year, s.commitments.month, s.commitments.weekBucket],
        set: { amount, updatedAt: new Date() },
      });
  }
  revalidatePath("/me");
}

// ---------- HR / Admin: targets ----------
export async function saveTargets(formData: FormData) {
  const editor = await requireRole("hr", "admin");
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  if (!year || month < 1 || month > 12) throw new Error("Bad period");
  const userIds = formData.getAll("userId").map(Number);

  for (const uid of userIds) {
    const f = (k: string) => formData.get(`${k}_${uid}`);
    const newBrandsTargets = Object.fromEntries(NEW_BRANDS.map((b) => [b, money(f(`nb_${b}`))]));
    const row = {
      valuesTarget: String(money(f("values"))),
      tlbTarget: Math.round(money(f("tlb"))),
      billingEffTarget: Math.round(money(f("billing"))),
      callsTarget: Math.round(money(f("calls"))),
      newBrandsTargets,
      updatedBy: editor.id,
      updatedAt: new Date(),
    };
    await db().insert(s.targets)
      .values({ userId: uid, year, month, quarter: quarterOf(month), ...row })
      .onConflictDoUpdate({ target: [s.targets.userId, s.targets.year, s.targets.month], set: row });
  }
  revalidatePath("/targets");
  revalidatePath("/admin");
}

/** Copy every rep's targets from the previous month into this month (only where missing). */
export async function copyTargetsFromPreviousMonth(formData: FormData) {
  await requireRole("hr", "admin");
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const py = month === 1 ? year - 1 : year;
  const pm = month === 1 ? 12 : month - 1;
  const prev = await db().select().from(s.targets).where(and(eq(s.targets.year, py), eq(s.targets.month, pm)));
  for (const t of prev) {
    await db().insert(s.targets).values({
      userId: t.userId, year, month, quarter: quarterOf(month), valuesTarget: t.valuesTarget, tlbTarget: t.tlbTarget,
      billingEffTarget: t.billingEffTarget, callsTarget: t.callsTarget, newBrandsTargets: t.newBrandsTargets,
    }).onConflictDoNothing();
  }
  revalidatePath("/targets");
}

// ---------- Admin: aliases, users, settings ----------
export async function addAlias(formData: FormData) {
  await requireRole("admin");
  const zohoName = String(formData.get("zohoName") ?? "").trim();
  const userId = Number(formData.get("userId"));
  if (!zohoName || !userId) return;
  await db().insert(s.userAliases).values({ zohoName, userId })
    .onConflictDoUpdate({ target: s.userAliases.zohoName, set: { userId } });
  await reassignByAlias(zohoName, userId);
  revalidatePath("/admin/settings");
}

export async function deleteAlias(formData: FormData) {
  await requireRole("admin");
  await db().delete(s.userAliases).where(eq(s.userAliases.id, Number(formData.get("id"))));
  revalidatePath("/admin/settings");
}

export async function setUserActive(formData: FormData) {
  const me = await requireRole("admin");
  const id = Number(formData.get("id"));
  if (id === me.id) return; // don't lock yourself out
  await db().update(s.users).set({ isActive: formData.get("active") === "true" }).where(eq(s.users.id, id));
  revalidatePath("/admin/settings");
}

export async function setExcludeUnsuccessfulCalls(formData: FormData) {
  await requireRole("admin");
  await setSetting(SETTING_KEYS.excludeUnsuccessfulCalls, formData.get("value") === "true");
  revalidatePath("/", "layout");
}
