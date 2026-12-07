import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Role } from "@/db/schema";

/** Use in every page / server action. Never trust a user id coming from the client. */
export async function requireRole(...roles: Role[]) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { userId, role, shortName } = session.user;
  if (roles.length && !roles.includes(role)) redirect(homeFor(role));
  return { id: userId, role, shortName };
}

export function homeFor(role: Role) {
  return role === "admin" ? "/admin" : role === "hr" ? "/team/values" : "/me";
}
