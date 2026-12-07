import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Role } from "@/db/schema";
import { isTargetEditor } from "./target-editors";

/** Use in every page / server action. Never trust a user id coming from the client. */
export async function requireRole(...roles: Role[]) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { userId, role, shortName } = session.user;
  if (roles.length && !roles.includes(role)) redirect(homeFor(role));
  return { id: userId, role, shortName };
}

/** Targets page: admin and HR can view; only the target editor(s) can view and change. */
export async function requireTargetViewer() {
  const user = await requireRole();
  const canEdit = isTargetEditor(user.id);
  if (!canEdit && user.role !== "admin" && user.role !== "hr") redirect(homeFor(user.role));
  return { ...user, canEdit };
}

/** For the save/copy target actions. */
export async function requireTargetEditor() {
  const user = await requireTargetViewer();
  if (!user.canEdit) throw new Error("Only the target editor can change targets");
  return user;
}

export function homeFor(role: Role) {
  return role === "admin" ? "/admin" : role === "hr" ? "/team/values" : "/me";
}
