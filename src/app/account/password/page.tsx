import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { auth, signOut } from "@/auth";
import { db, s } from "@/db";
import { PasswordInput } from "@/components/password-input";
import { Button, Card, Label, PageTitle } from "@/components/ui";

const MIN_LENGTH = 10;

const ERRORS: Record<string, string> = {
  current: "Your current password is not right.",
  short: `The new password must be at least ${MIN_LENGTH} characters.`,
  match: "The two new passwords do not match.",
  same: "The new password must be different from the current one.",
};

export default async function ChangePassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { error } = await searchParams;
  const temporary = session.user.mustChangePassword; // signed in with a temporary password (changing it is optional)

  async function change(formData: FormData) {
    "use server";
    const me = await auth();
    if (!me?.user) redirect("/login");
    const current = String(formData.get("current") ?? "");
    const next = String(formData.get("next") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    const back = (code: string) => redirect(`/account/password?error=${code}`);

    if (next.length < MIN_LENGTH) back("short");
    if (next !== confirm) back("match");
    if (next === current) back("same");

    const [u] = await db().select({ hash: s.users.passwordHash }).from(s.users).where(eq(s.users.id, me.user.userId)).limit(1);
    if (!u || !(await bcrypt.compare(current, u.hash))) back("current");

    await db()
      .update(s.users)
      .set({ passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false, failedLogins: 0, lockedUntil: null })
      .where(eq(s.users.id, me.user.userId));
    // sign out so the next session is issued with the new password (and without the "must change" flag)
    await signOut({ redirectTo: "/login?changed=1" });
  }

  return (
    <div className="max-w-md space-y-6">
      <PageTitle eyebrow="Account" title="Change password" subtitle={temporary ? "You signed in with a temporary password. We recommend choosing your own. You will be signed out and can sign in again with it." : "You will be signed out and can sign in again with the new password."} />
      <Card className="p-6">
        <form action={change} className="space-y-4">
          <div>
            <Label htmlFor="current">{temporary ? "Temporary password" : "Current password"}</Label>
            <PasswordInput id="current" name="current" required autoComplete="current-password" />
          </div>
          <div>
            <Label htmlFor="next">New password</Label>
            <PasswordInput id="next" name="next" required minLength={MIN_LENGTH} autoComplete="new-password" />
            <p className="mt-1 text-xs text-slate-500">At least {MIN_LENGTH} characters. Don&apos;t reuse a password from another site.</p>
          </div>
          <div>
            <Label htmlFor="confirm">Type the new password again</Label>
            <PasswordInput id="confirm" name="confirm" required minLength={MIN_LENGTH} autoComplete="new-password" />
          </div>
          {error && ERRORS[error] && <p className="text-sm text-red-600">{ERRORS[error]}</p>}
          <Button className="w-full">Change password</Button>
        </form>
      </Card>
    </div>
  );
}
