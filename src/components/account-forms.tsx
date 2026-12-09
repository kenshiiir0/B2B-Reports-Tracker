"use client";

import { useActionState } from "react";
import { createAccount, resetAccountPassword, type CreateState, type ResetState } from "@/app/admin/accounts/actions";
import { Button, Input, Label, Select } from "@/components/ui";

/** Shown once: the temporary password is not stored anywhere readable. */
function OneTimePassword({ email, password }: { email?: string; password: string }) {
  return (
    <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
      <p className="font-medium">Temporary password{email ? <> for <b>{email}</b></> : null}:</p>
      <p className="my-1 select-all font-mono text-base tracking-wide">{password}</p>
      <p className="text-xs text-teal-800">Copy it now and give it to the person privately. It is shown only once. They can change it any time with the key icon in the sidebar.</p>
    </div>
  );
}

export function CreateAccountForm() {
  const [state, action, pending] = useActionState<CreateState, FormData>(createAccount, {});
  return (
    <form action={action} className="space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" required /></div>
        <div><Label htmlFor="shortName">Short name (shown on trackers)</Label><Input id="shortName" name="shortName" required /></div>
        <div><Label htmlFor="email">Email (sign-in)</Label><Input id="email" name="email" type="email" required /></div>
        <div>
          <Label htmlFor="role">Role</Label>
          <Select id="role" name="role" defaultValue="rep">
            <option value="rep">Sales rep</option>
            <option value="admin">Admin</option>
            <option value="superadmin">Super admin</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="zoho">Zoho Sales Person (reps, optional)</Label>
          <Input id="zoho" name="zoho" placeholder="e.g. B2B | NEW REP" />
        </div>
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.created && <OneTimePassword email={state.created.email} password={state.created.password} />}
      <Button disabled={pending}>{pending ? "Creating…" : "Create account"}</Button>
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetAccountPassword, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.password && <OneTimePassword password={state.password} />}
      <Button variant="outline" disabled={pending}>{pending ? "Resetting…" : "Issue a temporary password"}</Button>
    </form>
  );
}
