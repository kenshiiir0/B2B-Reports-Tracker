"use client";

import { useActionState } from "react";
import { saveSettings, sendNow, sendTest, type SendState, type SettingsState } from "@/app/admin/emails/actions";
import { ConfirmForm } from "@/components/confirm";
import { Button, Label, Select } from "@/components/ui";

type Person = { id: number; name: string; email: string; role: string };

/** To / CC / on-off for the scheduled progress email. */
export function EmailSettingsForm({ people, toUserIds, ccUserIds, enabled }: { people: Person[]; toUserIds: number[]; ccUserIds: number[]; enabled: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  return (
    <ConfirmForm action={action} showChanges className="space-y-4 p-5" title="Save the progress email settings?"
      message="These are the settings you changed." confirmLabel="Yes, save">
      <div className="max-w-md">
        <Label htmlFor="to">To</Label>
        <Select id="to" name="to" defaultValue={toUserIds[0] ? String(toUserIds[0]) : ""}>
          <option value="">Choose a person</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.email}</option>)}
        </Select>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">CC</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="cc" value={p.id} data-group="CC" defaultChecked={ccUserIds.includes(p.id)} className="size-4 accent-teal-700" />
              <span>{p.name} <span className="text-slate-400">· {p.role}</span></span>
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">The person in To is never also copied.</p>
      </fieldset>
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" name="enabled" defaultChecked={enabled} className="size-4 accent-teal-700" />
        Send automatically at 12:00 nn and 4:00 pm
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state.saved && !pending && <p className="text-sm text-teal-700">Saved.</p>}
      </div>
    </ConfirmForm>
  );
}

function ResultLine({ state }: { state: SendState }) {
  const r = state.result;
  if (!r) return null;
  const tone = r.status === "sent" ? "text-teal-700" : r.status === "failed" ? "text-red-700" : "text-amber-700";
  const text = r.status === "sent" ? "Sent. It is now in the history below." : r.status === "failed" ? `Not sent: ${r.reason}` : `Not sent: ${r.reason}`;
  return <p className={`text-sm ${tone}`}>{text}</p>;
}

/** "Send a test to me" and "Send now". Both sync Zoho first if the last sync is over 10 minutes old. */
export function SendButtons() {
  const [testState, testAction, testPending] = useActionState<SendState>(sendTest, {});
  const [nowState, nowAction, nowPending] = useActionState<SendState>(sendNow, {});
  const busy = testPending || nowPending;
  return (
    <div className="space-y-3 p-5">
      <div className="flex flex-wrap gap-2">
        <ConfirmForm action={testAction} title="Send a test email to yourself?" message="Only you get it, at your work email." confirmLabel="Yes, send test">
          <Button type="submit" variant="outline" disabled={busy}>{testPending ? "Sending…" : "Send a test to me"}</Button>
        </ConfirmForm>
        <ConfirmForm action={nowAction} title="Send the progress email now?" message="It goes to the To and CC people right away, and is saved in the history." confirmLabel="Yes, send now">
          <Button type="submit" disabled={busy}>{nowPending ? "Sending…" : "Send now"}</Button>
        </ConfirmForm>
      </div>
      <ResultLine state={testState} />
      <ResultLine state={nowState} />
      <p className="text-xs text-slate-500">Both sync Zoho Books first when the last sync is more than 10 minutes old, so a send can take up to a minute.</p>
    </div>
  );
}
