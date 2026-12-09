import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { resetAccess, saveAccess, setAccountActive, unlockAccount, updateAccount } from "@/app/admin/accounts/actions";
import { ResetPasswordForm } from "@/components/account-forms";
import { ConfirmForm } from "@/components/confirm";
import { Badge, Button, Card, CardHeader, Input, Label, PageTitle, Select } from "@/components/ui";
import { db, s } from "@/db";
import { dateTime } from "@/lib/format";
import { defaultsFor, effectiveAccess, pagesFor, ROLE_LABEL, ROLE_TONE } from "@/lib/access";
import { requireSuperadmin } from "@/lib/rbac";

const SAVED: Record<string, string> = {
  details: "Details saved.", access: "Page access saved. It applies on the person's next click.",
  unlocked: "Account unlocked.", status: "Status saved.",
};

export default async function AccountPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const me = await requireSuperadmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [u] = await db().select().from(s.users).where(eq(s.users.id, id)).limit(1);
  if (!u) notFound();
  const { saved, error } = await searchParams;
  const self = u.id === me.id;
  const access = effectiveAccess(u.role, u.accessGrants, u.accessDenies, u.isRep);
  const defaults = new Set<string>(defaultsFor(u.role, u.isRep));
  const pages = pagesFor(u.role, u.isRep);
  const groups = [...new Set(pages.map((p) => p.group))];
  const locked = u.lockedUntil && new Date(u.lockedUntil) > new Date();

  return (
    <div className="max-w-4xl space-y-6">
      <PageTitle eyebrow="Manage Accounts" title={`${u.shortName} (${u.fullName})`} subtitle={u.email}
        action={<Link href="/admin/accounts" className="text-sm font-medium text-teal-700 hover:underline">← All accounts</Link>} />

      {saved && SAVED[saved] && <p className="rounded-md bg-teal-50 px-4 py-2 text-sm text-teal-800">{SAVED[saved]}</p>}
      {error && <p className="rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <Card>
        <CardHeader title="Details" description="Changing the role resets the default pages to that role's; custom page changes are kept where they still apply." />
        <ConfirmForm action={updateAccount} showChanges className="grid gap-3 p-5 sm:grid-cols-2"
          title={`Save ${u.shortName}'s details?`} message="These are the details you changed." confirmLabel="Yes, save">
          <input type="hidden" name="id" value={u.id} />
          <div><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" defaultValue={u.fullName} required /></div>
          <div><Label htmlFor="shortName">Short name</Label><Input id="shortName" name="shortName" defaultValue={u.shortName} required /></div>
          <div><Label htmlFor="email">Email (sign-in)</Label><Input id="email" name="email" type="email" defaultValue={u.email} required /></div>
          <div className="sm:col-span-2">
            <Label htmlFor="workEmail">Work email (optional)</Label>
            <Input id="workEmail" name="workEmail" type="email" defaultValue={u.workEmail ?? ""} placeholder={u.email} />
            <p className="mt-1 text-xs text-slate-500">Where the app sends them email (e.g. the progress email). Empty = the sign-in email. They can also set it on My profile.</p>
          </div>
          <div>
            <Label htmlFor="role">Role</Label>
            {self ? (
              <><input type="hidden" name="role" value={u.role} /><p className="py-2"><Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge> <span className="text-xs text-slate-500">(your own role can&apos;t be changed)</span></p></>
            ) : (
              <Select id="role" name="role" defaultValue={u.role}>
                <option value="rep">Sales rep</option>
                <option value="admin">Admin</option>
                <option value="superadmin">Super admin</option>
              </Select>
            )}
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
            <input type="checkbox" name="isRep" defaultChecked={u.isRep} className="mt-0.5 size-4 accent-teal-700" />
            <span>
              <span className="font-medium">Counts as a sales rep</span>
              <span className="block text-xs text-slate-500">Has their own column on the trackers, TST and export, and their own &quot;My&quot; pages. Always on for the Sales rep role; tick it for an admin who also sells.</span>
            </span>
          </label>
          <div className="sm:col-span-2">
            <Label htmlFor="zoho">Zoho Sales Person (label only)</Label>
            <Input id="zoho" name="zoho" defaultValue={u.zohoSalespersonName ?? ""} />
            <p className="mt-1 text-xs text-slate-500">Which invoices count for a rep is set by the aliases in <Link href="/admin/settings" className="text-teal-700 hover:underline">Settings</Link>. Only active reps appear on the trackers.</p>
          </div>
          <div className="sm:col-span-2"><Button>Save details</Button></div>
        </ConfirmForm>
      </Card>

      <Card>
        <CardHeader title="Pages this person can open"
          description={u.role === "superadmin" ? "Super admins can open every page, including Manage Accounts." : `Ticked = can open. Bold = default for ${ROLE_LABEL[u.role]}. Changes apply on their next click; no sign-out needed.`} />
        {u.role === "superadmin" ? (
          <p className="p-5 text-sm text-slate-600">All pages. To limit this person, change their role first.</p>
        ) : (
          <div className="p-5">
            <ConfirmForm action={saveAccess} showChanges className="space-y-5"
              title={`Save ${u.shortName}'s pages?`} message="It applies on their next click." confirmLabel="Yes, save">
              <input type="hidden" name="id" value={u.id} />
              {groups.map((g) => (
                <fieldset key={g}>
                  <legend className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">{g}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {pages.filter((p) => p.group === g).map((p) => (
                      <label key={p.key} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="page" value={p.key} data-group="Pages" defaultChecked={access.has(p.key)} className="size-4 accent-teal-700" />
                        <span className={defaults.has(p.key) ? "font-semibold" : ""}>{p.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <Button>Save pages</Button>
            </ConfirmForm>
            {(u.accessGrants.length > 0 || u.accessDenies.length > 0) && (
              <ConfirmForm action={resetAccess} className="mt-3" title={`Reset ${u.shortName}'s pages to the role's defaults?`}
                message="Every custom page change for this account is removed." confirmLabel="Yes, reset">
                <input type="hidden" name="id" value={u.id} />
                <Button variant="ghost">Back to the role&apos;s default pages</Button>
              </ConfirmForm>
            )}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Sign-in" />
        <div className="space-y-5 p-5 text-sm">
          <div className="flex flex-wrap gap-2">
            {u.isActive ? <Badge tone="green">active</Badge> : <Badge tone="red">switched off</Badge>}
            {locked && <Badge tone="red">locked until {dateTime(u.lockedUntil!)}</Badge>}
            {u.mustChangePassword && <Badge tone="amber">still on a temporary password</Badge>}
          </div>

          {!self && <div>
            <p className="mb-2 font-medium">Forgotten password</p>
            <ResetPasswordForm id={u.id} />
          </div>}

          {locked && (
            <ConfirmForm action={unlockAccount} title={`Unlock ${u.shortName}'s account?`} message="They can try to sign in again right away." confirmLabel="Yes, unlock">
              <input type="hidden" name="id" value={u.id} />
              <Button variant="outline">Unlock now</Button>
            </ConfirmForm>
          )}

          {!self && (
            <ConfirmForm action={setAccountActive} tone={u.isActive ? "danger" : "primary"}
              title={u.isActive ? `Switch off ${u.shortName}'s account?` : `Switch on ${u.shortName}'s account?`}
              message={u.isActive ? "They can't sign in, and any open session closes on their next click. Their data stays." : "They can sign in again."}
              confirmLabel={u.isActive ? "Yes, switch off" : "Yes, switch on"}>
              <input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.isActive)} />
              <p className="mb-2 text-slate-600">{u.isActive ? "Switching off stops sign-in and closes any open session on the next click. Their data stays." : "Switch on to let them sign in again."}</p>
              <Button variant={u.isActive ? "danger" : "outline"}>{u.isActive ? "Switch off account" : "Switch on account"}</Button>
            </ConfirmForm>
          )}
        </div>
      </Card>
    </div>
  );
}
