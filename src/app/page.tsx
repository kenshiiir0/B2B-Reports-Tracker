import { redirect } from "next/navigation";
import { homeFor, requireRole } from "@/lib/rbac";

export default async function Home() {
  const user = await requireRole();
  redirect(homeFor(user.role));
}
