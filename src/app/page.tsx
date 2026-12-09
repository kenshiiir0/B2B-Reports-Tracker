import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { homePath } from "@/lib/access";
import { requireUser } from "@/lib/rbac";

export default async function Home() {
  const user = await requireUser();
  const home = homePath(user.access);
  if (home !== "/") redirect(home);
  return (
    <div className="max-w-md space-y-6">
      <PageTitle eyebrow="Account" title="No pages yet" />
      <Card className="p-6 text-sm text-slate-600">No pages are switched on for your account. Ask the super admin to give you access.</Card>
    </div>
  );
}
