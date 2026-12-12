"use server";

import { revalidatePath, updateTag } from "next/cache";
import { DATA_TAG } from "@/lib/cache";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import { CALL_OUTCOME } from "@/db/schema";
import { NEW_BRANDS } from "@/lib/config";
import { nowInManila, quarterOf, weekBucketForDay, WEEKS } from "@/lib/period";
import { ACCOUNTS_TAG, requirePage, requireTargetEditor } from "@/lib/rbac";
import { reassignByAlias } from "@/lib/sync";
import { logTargetChanges, type FieldChange } from "@/lib/target-history";

const money = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[₱,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

// ---------- Rep: log a call ----------
const callSchema = z.object({
  customerId: z.string().optional(),
  hospitalName: z.string().trim().optional(),
  remarks: z.string().trim().max(4000).optional(),
});

export async function logCall(formData: FormData) {
  const user = await requirePage("me.calls");
  const data = callSchema.parse({
    customerId: formData.get("customerId") || undefined,
    hospitalName: formData.get("hospitalName") || undefined,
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
    outcome: CALL_OUTCOME, // no outcome picker: every logged call is an effective call
    remarks: data.remarks ?? null,
  });
  updateTag(DATA_TAG);
  revalidatePath("/calls");
  revalidatePath("/me");
  redirect("/calls?logged=1");
}

// ---------- Rep: weekly commitments ----------
/** Weekly commitments (CMT) for every rep, typed on the Targets page by the target editor only. */
export async function saveTeamCommitments(formData: FormData) {
  const editor = await requireTargetEditor();
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  if (!year || month < 1 || month > 12) throw new Error("Bad period");
  const userIds = formData.getAll("userId").map(Number);
  // what was there before, for the edit history
  const before = await db().select().from(s.commitments).where(and(eq(s.commitments.year, year), eq(s.commitments.month, month)));
  const old = new Map(before.map((c) => [`${c.userId}:${c.weekBucket}`, Number(c.amount)]));
  const changes: FieldChange[] = [];
  for (const uid of userIds) {
    for (const w of WEEKS) {
      const value = money(formData.get(`${w}_${uid}`));
      changes.push({ userId: uid, field: `cmt:${w}`, oldValue: old.get(`${uid}:${w}`) ?? null, newValue: value });
      const amount = String(value);
      await db().insert(s.commitments)
        .values({ userId: uid, year, month, weekBucket: w, amount })
        .onConflictDoUpdate({
          target: [s.commitments.userId, s.commitments.year, s.commitments.month, s.commitments.weekBucket],
          set: { amount, updatedAt: new Date() },
        });
    }
  }
  await logTargetChanges({ kind: "cmt", year, month, changedBy: editor.id, changes });
  updateTag(DATA_TAG);
  revalidatePath("/targets");
  revalidatePath("/admin");
  revalidatePath("/me");
}

// ---------- Targets (only accounts with the "targets.edit" access point) ----------
export async function saveTargets(formData: FormData) {
  const editor = await requireTargetEditor();
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  if (!year || month < 1 || month > 12) throw new Error("Bad period");
  const userIds = formData.getAll("userId").map(Number);
  // what was there before, for the edit history
  const before = new Map((await db().select().from(s.targets)
    .where(and(eq(s.targets.year, year), eq(s.targets.month, month)))).map((t) => [t.userId, t]));
  const changes: FieldChange[] = [];

  for (const uid of userIds) {
    const f = (k: string) => formData.get(`${k}_${uid}`);
    const newBrandsTargets = Object.fromEntries(NEW_BRANDS.map((b) => [b, money(f(`nb_${b}`))]));
    changes.push(...targetFieldChanges(uid, before.get(uid), {
      values: money(f("values")), tlb: Math.round(money(f("tlb"))), billing: Math.round(money(f("billing"))),
      calls: Math.round(money(f("calls"))), newBrands: newBrandsTargets,
    }));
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
  await logTargetChanges({ kind: "save", year, month, changedBy: editor.id, changes });
  updateTag(DATA_TAG);
  revalidatePath("/targets");
  revalidatePath("/admin");
}

/** One rep's target numbers before (a targets row, or none) and after, as history rows. */
function targetFieldChanges(userId: number, old: typeof s.targets.$inferSelect | undefined,
  next: { values: number; tlb: number; billing: number; calls: number; newBrands: Record<string, number> }): FieldChange[] {
  const was = (v: number | string | undefined) => (old ? Number(v ?? 0) : null);
  const brands = new Set([...Object.keys(next.newBrands), ...Object.keys(old?.newBrandsTargets ?? {})]);
  return [
    { userId, field: "values", oldValue: was(old?.valuesTarget), newValue: next.values },
    { userId, field: "tlb", oldValue: was(old?.tlbTarget), newValue: next.tlb },
    { userId, field: "billing", oldValue: was(old?.billingEffTarget), newValue: next.billing },
    { userId, field: "calls", oldValue: was(old?.callsTarget), newValue: next.calls },
    ...[...brands].map((b) => ({ userId, field: `nb:${b}`, oldValue: old ? Number(old.newBrandsTargets?.[b] ?? 0) : null, newValue: Number(next.newBrands[b] ?? 0) })),
  ];
}

/** Copy every rep's targets from the previous month into this month (only where missing). */
export async function copyTargetsFromPreviousMonth(formData: FormData) {
  const editor = await requireTargetEditor();
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const py = month === 1 ? year - 1 : year;
  const pm = month === 1 ? 12 : month - 1;
  const prev = await db().select().from(s.targets).where(and(eq(s.targets.year, py), eq(s.targets.month, pm)));
  const changes: FieldChange[] = [];
  for (const t of prev) {
    const added = await db().insert(s.targets).values({
      userId: t.userId, year, month, quarter: quarterOf(month), valuesTarget: t.valuesTarget, tlbTarget: t.tlbTarget,
      billingEffTarget: t.billingEffTarget, callsTarget: t.callsTarget, newBrandsTargets: t.newBrandsTargets,
      updatedBy: editor.id,
    }).onConflictDoNothing().returning({ id: s.targets.id });
    if (added.length) changes.push(...targetFieldChanges(t.userId, undefined, {
      values: Number(t.valuesTarget), tlb: t.tlbTarget, billing: t.billingEffTarget, calls: t.callsTarget, newBrands: t.newBrandsTargets,
    }));
  }
  await logTargetChanges({ kind: "copy", year, month, changedBy: editor.id, changes });
  updateTag(DATA_TAG);
  revalidatePath("/targets");
}

// ---------- Admin: aliases, users, settings ----------
export async function addAlias(formData: FormData) {
  await requirePage("admin.settings");
  const zohoName = String(formData.get("zohoName") ?? "").trim();
  const userId = Number(formData.get("userId"));
  if (!zohoName || !userId) return;
  await db().insert(s.userAliases).values({ zohoName, userId })
    .onConflictDoUpdate({ target: s.userAliases.zohoName, set: { userId } });
  await reassignByAlias(zohoName, userId);
  updateTag(DATA_TAG);
  revalidatePath("/admin/settings");
}

export async function deleteAlias(formData: FormData) {
  await requirePage("admin.settings");
  await db().delete(s.userAliases).where(eq(s.userAliases.id, Number(formData.get("id"))));
  updateTag(DATA_TAG);
  revalidatePath("/admin/settings");
}

export async function setUserActive(formData: FormData) {
  const me = await requirePage("admin.settings");
  const id = Number(formData.get("id"));
  if (id === me.id) return; // don't lock yourself out
  // only a super admin can switch a super admin account on or off
  const where = me.role === "superadmin" ? eq(s.users.id, id) : and(eq(s.users.id, id), ne(s.users.role, "superadmin"));
  await db().update(s.users).set({ isActive: formData.get("active") === "true" }).where(where);
  updateTag(DATA_TAG);
  updateTag(ACCOUNTS_TAG);
  revalidatePath("/admin/settings");
}

