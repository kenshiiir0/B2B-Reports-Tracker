"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import { roleEnum, type Role } from "@/db/schema";
import { diffFromDefaults } from "@/lib/access";
import { DATA_TAG } from "@/lib/cache";
import { ACCOUNTS_TAG, requireSuperadmin } from "@/lib/rbac";
import { reassignByAlias } from "@/lib/sync";
import { tempPassword } from "@/lib/temp-password";

// Manage Accounts: super admin only. Every action checks that again on the server.

const ROLES = roleEnum.enumValues.filter((r) => r !== "hr") as [Role, ...Role[]];
const details = z.object({
  fullName: z.string().trim().min(1, "Full name is required"),
  shortName: z.string().trim().min(1, "Short name is required"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  /** "hospital" = Hospital rep: stored as role "rep" with is_rep off (see roleFields). */
  role: z.enum([...ROLES, "hospital"]),
  /** Optional: where the app emails this person; empty = the sign-in email. */
  workEmail: z.string().trim().toLowerCase().email("Enter a valid work email").or(z.literal("")).optional()
    .transform((v) => v || null),
});

/** The role picker's choice as stored: B2B sales reps always count as reps, hospital reps never, admins by the tick box. */
function roleFields(choice: Role | "hospital", formData: FormData): { role: Role; isRep: boolean } {
  if (choice === "hospital") return { role: "rep", isRep: false };
  return { role: choice, isRep: choice === "rep" || formData.get("isRep") === "on" };
}

export type CreateState = { error?: string; created?: { id: number; email: string; password: string } };
export type ResetState = { error?: string; password?: string };

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" && e !== null && ("code" in e ? (e as { code?: string }).code === "23505" : String(e).includes("duplicate key"));

function changed() {
  updateTag(ACCOUNTS_TAG);
  updateTag(DATA_TAG); // names and roles show on the trackers
  revalidatePath("/admin/accounts", "layout");
  revalidatePath("/admin/settings");
}

export async function createAccount(_prev: CreateState, formData: FormData): Promise<CreateState> {
  await requireSuperadmin();
  const parsed = details.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the fields" };
  const zoho = String(formData.get("zoho") ?? "").trim() || null;

  const password = tempPassword();
  try {
    const [u] = await db().insert(s.users).values({
      ...parsed.data, ...roleFields(parsed.data.role, formData), zohoSalespersonName: zoho,
      passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true,
    }).returning({ id: s.users.id });
    if (zoho && parsed.data.role !== "hospital") { // aliases only map B2B invoices
      await db().insert(s.userAliases).values({ zohoName: zoho, userId: u.id })
        .onConflictDoUpdate({ target: s.userAliases.zohoName, set: { userId: u.id } });
      await reassignByAlias(zoho, u.id);
    }
    changed();
    return { created: { id: u.id, email: parsed.data.email, password } };
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "An account with this email already exists." };
    throw e;
  }
}

/** Common guard: the target must exist; a super admin cannot demote or switch off their own account. */
async function target(formData: FormData) {
  const me = await requireSuperadmin();
  const id = Number(formData.get("id"));
  const [u] = await db().select().from(s.users).where(eq(s.users.id, id)).limit(1);
  if (!u) redirect("/admin/accounts");
  return { me, u, self: u.id === me.id };
}

export async function updateAccount(formData: FormData) {
  const { u, self } = await target(formData);
  const back = (q: string) => redirect(`/admin/accounts/${u.id}?${q}`);
  const parsed = details.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(`error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the fields")}`);
  const data = parsed.data!;
  const access = roleFields(data.role, formData);
  if (self && access.role !== u.role) back("error=" + encodeURIComponent("You can't change your own role."));
  const zoho = String(formData.get("zoho") ?? "").trim() || null;
  try {
    await db().update(s.users).set({ ...data, ...access, zohoSalespersonName: zoho }).where(eq(s.users.id, u.id));
  } catch (e) {
    if (isUniqueViolation(e)) back("error=" + encodeURIComponent("Another account already uses this email."));
    throw e;
  }
  changed();
  back("saved=details");
}

export async function saveAccess(formData: FormData) {
  const { u } = await target(formData);
  if (u.role === "superadmin") redirect(`/admin/accounts/${u.id}`); // always has every page
  const { grants, denies } = diffFromDefaults(u.role, formData.getAll("page").map(String), u.isRep);
  await db().update(s.users).set({ accessGrants: grants, accessDenies: denies }).where(eq(s.users.id, u.id));
  changed();
  redirect(`/admin/accounts/${u.id}?saved=access`);
}

export async function resetAccess(formData: FormData) {
  const { u } = await target(formData);
  await db().update(s.users).set({ accessGrants: [], accessDenies: [] }).where(eq(s.users.id, u.id));
  changed();
  redirect(`/admin/accounts/${u.id}?saved=access`);
}

export async function resetAccountPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const { u, self } = await target(formData);
  if (self) return { error: "Use My profile (your name in the sidebar) to change your own password." };
  const password = tempPassword();
  await db().update(s.users)
    .set({ passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true, failedLogins: 0, lockedUntil: null })
    .where(eq(s.users.id, u.id));
  changed();
  return { password };
}

export async function unlockAccount(formData: FormData) {
  const { u } = await target(formData);
  await db().update(s.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, u.id));
  changed();
  redirect(`/admin/accounts/${u.id}?saved=unlocked`);
}

export async function setAccountActive(formData: FormData) {
  const { u, self } = await target(formData);
  if (self) redirect(`/admin/accounts/${u.id}?error=` + encodeURIComponent("You can't switch off your own account."));
  await db().update(s.users).set({ isActive: formData.get("active") === "true" }).where(eq(s.users.id, u.id));
  changed();
  redirect(`/admin/accounts/${u.id}?saved=status`);
}
