import { cache } from "react";
import { redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, s } from "@/db";
import type { Role } from "@/db/schema";
import { effectiveAccess, homePath, type PageKey } from "./access";

/** Cleared (updateTag) whenever an account's role, access or active flag changes. */
export const ACCOUNTS_TAG = "accounts";

// Role and access are read from the database (not the sign-in cookie), so a change on Manage Accounts or a
// deactivation applies on the next click. Cached on the server; every account write clears ACCOUNTS_TAG.
const loadAccount = unstable_cache(
  async (id: number) => {
    const [u] = await db()
      .select({
        id: s.users.id, shortName: s.users.shortName, role: s.users.role, isActive: s.users.isActive, isRep: s.users.isRep,
        accessGrants: s.users.accessGrants, accessDenies: s.users.accessDenies,
      })
      .from(s.users).where(eq(s.users.id, id)).limit(1);
    return u ?? null;
  },
  ["account-access-v2"],
  { tags: [ACCOUNTS_TAG], revalidate: 300 },
);

export type CurrentUser = { id: number; role: Role; isRep: boolean; shortName: string; access: Set<PageKey> };

/** The signed-in account, or null (for route handlers, which answer 403 instead of redirecting). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  if (!session?.user) return null;
  const a = await loadAccount(session.user.userId);
  if (!a || !a.isActive) return null;
  return { id: a.id, role: a.role, isRep: a.isRep, shortName: a.shortName, access: effectiveAccess(a.role, a.accessGrants, a.accessDenies, a.isRep) };
});

/** Use in every page / server action. Never trust a user id coming from the client. */
export async function requireUser(): Promise<CurrentUser> {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=inactive");
  return user;
}

/** Signed in and allowed to open at least one of these pages; otherwise sent to their own home page. */
export async function requirePage(...keys: PageKey[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!keys.some((k) => user.access.has(k))) redirect(homePath(user.access));
  return user;
}

export async function requireSuperadmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "superadmin") redirect(homePath(user.access));
  return user;
}

/** Targets page: anyone with view or change access; only "targets.edit" can save. */
export async function requireTargetViewer() {
  const user = await requirePage("targets.view", "targets.edit");
  return { ...user, canEdit: user.access.has("targets.edit") };
}

/** For the save/copy target actions. */
export async function requireTargetEditor() {
  const user = await requireUser();
  if (!user.access.has("targets.edit")) throw new Error("You are not allowed to change targets");
  return user;
}
