"use client";

import { useState } from "react";
import { ConfirmForm } from "./confirm";
import { Button, Input, Label, Textarea } from "./ui";

type Customer = { customerId: string; customerName: string; city: string | null };

export function CallForm({ customers, action }: { customers: Customer[]; action: (f: FormData) => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [manual, setManual] = useState(false);
  const [hospitalName, setHospitalName] = useState("");
  const [returnToSearch, setReturnToSearch] = useState(false);
  const q = query.trim().toLowerCase();
  const matches = q ? customers.filter((customer) => customer.customerName.toLowerCase().includes(q)).slice(0, 8) : [];
  const chosen = customers.find((customer) => customer.customerId === selected);
  const name = manual ? hospitalName.trim() : chosen?.customerName;

  return (
    <ConfirmForm action={action} className="space-y-6" title="Save this call?"
      message={<>This will log an effective call to <strong>{name}</strong> with your name and today&apos;s date.</>}
      confirmLabel="Save call">
      <input type="hidden" name="customerId" value={manual ? "__new" : selected} />

      <section aria-label="Hospital or customer" className="space-y-3">
        {manual ? (
          <>
            <div>
              <Label htmlFor="hospital-name">Hospital name</Label>
              <Input id="hospital-name" name="hospitalName" autoFocus value={hospitalName} onChange={(event) => setHospitalName(event.target.value)} required />
            </div>
            <button type="button" onClick={() => { setReturnToSearch(true); setManual(false); }} className="text-sm font-semibold text-brand hover:underline">Search existing customers</button>
          </>
        ) : chosen ? (
          <>
            <p className="text-sm font-semibold text-ink">Hospital / customer</p>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ded2ff] bg-brand-soft px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold break-words text-ink">{chosen.customerName}</p>
                {chosen.city && <p className="text-sm text-slate-600">{chosen.city}</p>}
              </div>
              <button type="button" autoFocus onClick={() => { setReturnToSearch(true); setSelected(""); }} className="text-sm font-semibold text-brand hover:underline">Change customer</button>
            </div>
          </>
        ) : (
          <>
            <div>
              <Label htmlFor="customer-search">Search hospital or customer</Label>
              <Input id="customer-search" autoFocus={returnToSearch} value={query} autoComplete="off"
                onChange={(event) => setQuery(event.target.value)} placeholder="Type a hospital name" />
            </div>
            {q && (matches.length ? (
              <ul aria-label="Matching customers" className="max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                {matches.map((customer) => (
                  <li key={customer.customerId}>
                    <button type="button" className="block w-full px-4 py-3 text-left hover:bg-brand-soft focus-visible:outline-offset-[-3px]"
                      onClick={() => setSelected(customer.customerId)}>
                      <span className="block text-sm font-semibold text-ink">{customer.customerName}</span>
                      {customer.city && <span className="block text-xs text-slate-600">{customer.city}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p role="status" className="text-sm text-slate-600">No matching customers.</p>)}
            <button type="button" onClick={() => setManual(true)} className="text-sm font-semibold text-brand hover:underline">Enter an unlisted hospital</button>
          </>
        )}
      </section>

      <div>
        <Label htmlFor="remarks">Remarks <span className="font-normal text-slate-600">(optional)</span></Label>
        <Textarea id="remarks" name="remarks" rows={4} maxLength={4000} placeholder="Who you spoke with and any next steps" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-[28ch] text-xs leading-5 text-slate-600">The tracker records your name and the date automatically.</p>
        <Button disabled={!name}>Save call</Button>
      </div>
    </ConfirmForm>
  );
}
