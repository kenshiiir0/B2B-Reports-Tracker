import type { ReactNode } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { signOut } from "@/auth";
import { db, s } from "@/db";
import { ConfirmForm } from "@/components/confirm";
import { PasswordInput } from "@/components/password-input";
import { Badge, Button, Card, CardHeader, Input, Label, PageTitle } from "@/components/ui";
import { PAGES, roleLabel, ROLE_TONE } from "@/lib/access";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/lib/rbac";

const MIN_LENGTH = 10;

const ERRORS: Record<string, string> = {
  current: "Your current password is not right.",
  short: `The new password must be at least ${MIN_LENGTH} characters.`,
  match: "The two new passwords do not match.",
  same: "The new password must be different from the current one.",
};

const WORK_EMAIL_ERRORS: Record<string, string> = {
  invalid: "Enter a valid email address, or leave it empty.",
};

const workEmailSchema = z.string().trim().toLowerCase().email().or(z.literal(""));

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid gap-1 py-2.5 sm:grid-cols-[12rem_1fr]"><dt className="text-slate-500">{label}</dt><dd className="text-slate-900">{children}</dd></div>;
}

/** My profile: every account (rep, admin, super admin). Details are read-only; the super admin changes them. */
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; work?: string }> }) {
  const me = await requireUser();
  const { error, saved, work } = await searchParams;
  const d = db();
  const [[u], aliases] = await d.batch([
    d.select().from(s.users).where(eq(s.users.id, me.id)).limit(1),
    d.select({ name: s.userAliases.zohoName }).from(s.userAliases).where(eq(s.userAliases.userId, me.id)).orderBy(asc(s.userAliases.zohoName)),
  ]);
  if (!u) redirect("/login");
  const pages = PAGES.filter((p) => me.access.has(p.key));
  const initials = u.shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  /** Where the app emails this person (progress email etc.). Empty = the sign-in email. */
  async function saveWorkEmail(formData: FormData) {
    "use server";
    const user = await requireUser();
    const parsed = workEmailSchema.safeParse(String(formData.get("workEmail") ?? ""));
    if (!parsed.success) redirect("/account?work=invalid#work-email");
    await db().update(s.users).set({ workEmail: parsed.data || null }).where(eq(s.users.id, user.id));
    revalidatePath("/account");
    redirect("/account?saved=work#work-email");
  }

  async function changePassword(formData: FormData) {
    "use server";
    const user = await requireUser();
    const current = String(formData.get("current") ?? "");
    const next = String(formData.get("next") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    const back = (code: string) => redirect(`/account?error=${code}#password`);

    if (next.length < MIN_LENGTH) back("short");
    if (next !== confirm) back("match");
    if (next === current) back("same");

    const [row] = await db().select({ hash: s.users.passwordHash }).from(s.users).where(eq(s.users.id, user.id)).limit(1);
    if (!row || !(await bcrypt.compare(current, row.hash))) back("current");

    await db()
      .update(s.users)
      .set({ passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false, failedLogins: 0, lockedUntil: null })
      .where(eq(s.users.id, user.id));
    // sign out so the next session is issued with the new password
    await signOut({ redirectTo: "/login?changed=1" });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle eyebrow="Account" title="My profile" />

      <Card>
        <div className="flex items-center gap-4 border-b border-slate-100 px-5 py-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-slate-800 text-lg font-semibold text-white">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-slate-900">{u.fullName}</p>
            <p className="text-sm text-slate-500"><Badge tone={ROLE_TONE[u.role]}>{roleLabel(u.role, u.isRep)}</Badge></p>
          </div>
        </div>
        <dl className="divide-y divide-slate-100 px-5 text-sm">
          <Row label="Short name (on trackers)">{u.shortName}</Row>
          <Row label="Email (sign-in)">{u.email}</Row>
          <div id="work-email" className="grid gap-1 py-2.5 sm:grid-cols-[12rem_1fr]">
            <dt className="pt-2 text-slate-500">Work email</dt>
            <dd>
              <ConfirmForm action={saveWorkEmail} showChanges className="flex flex-wrap items-center gap-2"
                title="Save your work email?" message="The app will send your emails (e.g. the progress email) to this address. Empty = your sign-in email."
                confirmLabel="Yes, save">
                <Input name="workEmail" type="email" defaultValue={u.workEmail ?? ""} placeholder={u.email} aria-label="Work email" className="max-w-xs" />
                <Button>Save</Button>
              </ConfirmForm>
              <p className="mt-1 text-xs text-slate-500">
                Where the app sends you email. {u.workEmail ? <>Emails go to <b>{u.workEmail}</b>.</> : <>Empty: emails go to your sign-in email.</>}
              </p>
              {saved === "work" && <p className="mt-1 text-xs text-teal-700">Saved.</p>}
              {work && WORK_EMAIL_ERRORS[work] && <p className="mt-1 text-xs text-red-600">{WORK_EMAIL_ERRORS[work]}</p>}
            </dd>
          </div>
          {u.isRep && (
            <Row label="Zoho Sales Person">{aliases.length ? aliases.map((a) => <span key={a.name} className="mr-2 font-mono text-xs">{a.name}</span>) : <span className="text-slate-400">not linked yet: ask the super admin</span>}</Row>
          )}
          <Row label="Account since">{dateTime(u.createdAt)}</Row>
          <Row label="Pages I can open">{pages.map((p) => p.label).join(" · ") || "None"}{u.role === "superadmin" && " · Manage Accounts"}</Row>
        </dl>
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">To change your name, sign-in email or pages, ask the super admin.</p>
      </Card>

      <Card id="password">
        <CardHeader title="Change password"
          description={u.mustChangePassword ? "You are still using the temporary password you were given. We recommend choosing your own. You will be signed out and can sign in again with it." : "You will be signed out and can sign in again with the new password."} />
        <ConfirmForm action={changePassword} className="max-w-md space-y-4 p-5" title="Change your password?"
          message="You will be signed out right after, and sign in again with the new password." confirmLabel="Yes, change it">
          <div>
            <Label htmlFor="current">{u.mustChangePassword ? "Temporary password" : "Current password"}</Label>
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
          <Button>Change password</Button>
        </ConfirmForm>
      </Card>
    </div>
  );
}
