"use client";

import { useEffect, useRef, useState } from "react";
import { Label, Select } from "@/components/ui";

/**
 * Role picker + "Counts as a sales rep", for New account and the account page. A hospital rep never counts as a
 * B2B rep, so the tick box is not shown for that role (the server decides it anyway, see roleFields in actions.ts).
 * `fixedRole` = your own account: the role can't be changed.
 */
export function RoleFields({ initial, isRep, hint, fixedRole }: {
  initial: string; isRep?: boolean; hint: string; fixedRole?: React.ReactNode;
}) {
  const [role, setRole] = useState(initial);
  const select = useRef<HTMLSelectElement>(null);

  // The form goes back to its loaded values after a save attempt; follow the picker when it does.
  useEffect(() => {
    const form = select.current?.form;
    if (!form) return;
    const onReset = () => setTimeout(() => { if (select.current) setRole(select.current.value); });
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  return (
    <>
      <div>
        <Label htmlFor="role">Role</Label>
        {fixedRole ?? (
          <Select ref={select} id="role" name="role" defaultValue={initial} onChange={(e) => setRole(e.target.value)}>
            <option value="rep">Sales rep (B2B)</option>
            <option value="hospital">Hospital rep (Hospital Division page only)</option>
            <option value="admin">Admin</option>
            <option value="superadmin">Super admin</option>
          </Select>
        )}
      </div>
      {role !== "hospital" && (
        <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" name="isRep" defaultChecked={isRep} className="mt-0.5 size-4 accent-teal-700" />
          <span>
            <span className="font-medium">Counts as a sales rep</span>
            <span className="block text-xs text-slate-500">{hint}</span>
          </span>
        </label>
      )}
    </>
  );
}
