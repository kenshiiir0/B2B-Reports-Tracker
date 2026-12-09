"use client";
import { useState } from "react";
import { callOutcomes } from "@/db/schema";
import { ConfirmForm } from "./confirm";
import { Button, Input, Label, Select, Textarea } from "./ui";

type Customer = { customerId: string; customerName: string; city: string | null };

export function CallForm({ customers, action }: { customers: Customer[]; action: (f: FormData) => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>("");
  const q = query.trim().toLowerCase();
  const matches = q ? customers.filter((c) => c.customerName.toLowerCase().includes(q)).slice(0, 8) : [];
  const chosen = customers.find((c) => c.customerId === selected);

  return (
    <ConfirmForm action={action} className="space-y-5" title="Save this call?"
      message={<>Logged as an effective call{chosen ? <> to <b>{chosen.customerName}</b></> : null}, with your name and today&apos;s date.</>}
      confirmLabel="Yes, save call">
      <div>
        <Label>Hospital / customer</Label>
        <input type="hidden" name="customerId" value={selected} />
        {chosen ? (
          <div className="flex items-center justify-between rounded-md border border-teal-300 bg-teal-50 px-3 py-2 text-sm">
            <span><b>{chosen.customerName}</b>{chosen.city && <span className="text-slate-500"> · {chosen.city}</span>}</span>
            <button type="button" className="text-teal-700 underline" onClick={() => setSelected("")}>change</button>
          </div>
        ) : selected === "__new" ? (
          <div className="space-y-2">
            <Input name="hospitalName" placeholder="Name of the new / unlisted hospital" required autoFocus />
            <button type="button" className="text-sm text-teal-700 underline" onClick={() => setSelected("")}>search the list instead</button>
          </div>
        ) : (
          <div className="relative">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type to search synced Zoho customers…" />
            {q && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-slate-200 bg-white text-sm shadow-lg">
                {matches.map((c) => (
                  <li key={c.customerId}>
                    <button type="button" className="w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => setSelected(c.customerId)}>
                      {c.customerName}{c.city && <span className="text-slate-400"> · {c.city}</span>}
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" className="w-full border-t border-slate-100 px-3 py-2 text-left font-medium text-teal-700 hover:bg-slate-50" onClick={() => setSelected("__new")}>
                    + New / unlisted hospital
                  </button>
                </li>
              </ul>
            )}
          </div>
        )}
      </div>

      <div>
        <Label htmlFor="outcome">Call outcome</Label>
        <Select id="outcome" name="outcome" required defaultValue="">
          <option value="" disabled>Select outcome…</option>
          {callOutcomes.map((o) => <option key={o}>{o}</option>)}
        </Select>
      </div>

      <div>
        <Label htmlFor="remarks">Remarks</Label>
        <Textarea id="remarks" name="remarks" rows={5} placeholder="Who you spoke with, products discussed, next steps…" />
      </div>

      <Button disabled={!selected}>Save call</Button>
      <p className="text-xs text-slate-500">Your name, the date/time and the week (W1–W4) are recorded automatically.</p>
    </ConfirmForm>
  );
}
