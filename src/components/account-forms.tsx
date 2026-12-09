"use client";

import { useActionState, useRef, useState } from "react";
import { createAccount, resetAccountPassword, type CreateState, type ResetState } from "@/app/admin/accounts/actions";
import { ConfirmForm } from "@/components/confirm";
import { Button, Input, Label, Select } from "@/components/ui";

/** Shown once: the temporary password is not stored anywhere readable. */
function OneTimePassword({ email, password }: { email?: string; password: string }) {
  return (
    <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
      <p className="font-medium">Temporary password{email ? <> for <b>{email}</b></> : null}:</p>
      <p className="my-1 select-all font-mono text-base tracking-wide">{password}</p>
      <p className="text-xs text-teal-800">Copy it now and give it to the person privately. It is shown only once. They can change it any time on My profile (click their name in the sidebar).</p>
    </div>
  );
}

/** "New account" button for the page header; the form opens in a modal (Esc or Cancel closes it). */
export function NewAccountButton() {
  const ref = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0); // a fresh, empty form each time it opens
  const open = () => { setRound((r) => r + 1); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  return (
    <>
      <Button onClick={open}>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
        New account
      </Button>
      <dialog ref={ref} aria-labelledby="new-account-title"
        className="m-auto w-[min(42rem,calc(100vw-2rem))] rounded-xl border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/40">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="new-account-title" className="font-semibold text-slate-900">New account</h2>
            <p className="mt-0.5 text-sm text-slate-500">Gets a temporary password, shown once. Reps also need their Zoho Sales Person so their invoices are counted.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg>
          </button>
        </div>
        <CreateAccountForm key={round} onClose={close} />
      </dialog>
    </>
  );
}

function CreateAccountForm({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createAccount, {});
  if (state.created) {
    return (
      <div className="space-y-4 p-5">
        <OneTimePassword email={state.created.email} password={state.created.password} />
        <div className="flex justify-end"><Button type="button" onClick={onClose}>Done</Button></div>
      </div>
    );
  }
  return (
    <ConfirmForm action={action} className="space-y-4 p-5" title="Create this account?"
      message="The person gets a temporary password, shown once on the next screen." confirmLabel="Yes, create">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" required autoFocus /></div>
        <div><Label htmlFor="shortName">Short name (shown on trackers)</Label><Input id="shortName" name="shortName" required /></div>
        <div><Label htmlFor="email">Email (sign-in)</Label><Input id="email" name="email" type="email" required /></div>
        <div><Label htmlFor="workEmail">Work email (optional)</Label><Input id="workEmail" name="workEmail" type="email" placeholder="Empty = the sign-in email" /></div>
        <div>
          <Label htmlFor="role">Role</Label>
          <Select id="role" name="role" defaultValue="rep">
            <option value="rep">Sales rep</option>
            <option value="admin">Admin</option>
            <option value="superadmin">Super admin</option>
          </Select>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" name="isRep" className="mt-0.5 size-4 accent-teal-700" />
          <span>
            <span className="font-medium">Counts as a sales rep</span>
            <span className="block text-xs text-slate-500">For an admin who also sells. Sales rep accounts always count.</span>
          </span>
        </label>
        <div className="sm:col-span-2">
          <Label htmlFor="zoho">Zoho Sales Person (reps, optional)</Label>
          <Input id="zoho" name="zoho" placeholder="e.g. B2B | NEW REP" />
        </div>
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={pending}>{pending ? "Creating…" : "Create account"}</Button>
      </div>
    </ConfirmForm>
  );
}

export function ResetPasswordForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetAccountPassword, {});
  return (
    <ConfirmForm action={action} className="space-y-3" tone="danger" title="Issue a new temporary password?"
      message="Their current password stops working right away. The new one is shown once." confirmLabel="Yes, reset password">
      <input type="hidden" name="id" value={id} />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.password && <OneTimePassword password={state.password} />}
      <Button variant="outline" disabled={pending}>{pending ? "Resetting…" : "Issue a temporary password"}</Button>
    </ConfirmForm>
  );
}
