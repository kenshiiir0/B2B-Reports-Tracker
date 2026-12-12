import { db, s } from "@/db";

export type TargetChangeKind = "save" | "copy" | "cmt";
export type FieldChange = { userId: number; field: string; oldValue: number | null; newValue: number };

/** Readable name of a target_changes.field. */
export function fieldLabel(field: string) {
  if (field.startsWith("nb:")) return `${field.slice(3)} (₱)`;
  if (field.startsWith("cmt:")) return `${field.slice(4)} commitment (₱)`;
  return ({ values: "Values (₱)", tlb: "TLB", billing: "Billing Eff.", calls: "Calls" } as Record<string, string>)[field] ?? field;
}

/** Peso fields show ₱; counts don't. */
export const isMoneyField = (field: string) => field === "values" || field.startsWith("nb:") || field.startsWith("cmt:");

export const KIND_LABEL: Record<TargetChangeKind, string> = {
  save: "Saved targets",
  copy: "Copied last month's targets",
  cmt: "Saved weekly commitments",
};

/** Writes one save's changes (only numbers that really changed) under a single batch id. */
export async function logTargetChanges(opts: {
  kind: TargetChangeKind; year: number; month: number; changedBy: number; changes: FieldChange[];
}) {
  const changes = opts.changes.filter((c) => (c.oldValue ?? 0) !== c.newValue);
  if (!changes.length) return;
  const batchId = crypto.randomUUID();
  await db().insert(s.targetChanges).values(changes.map((c) => ({
    batchId, kind: opts.kind, year: opts.year, month: opts.month, changedBy: opts.changedBy,
    userId: c.userId, field: c.field,
    oldValue: c.oldValue === null ? null : String(c.oldValue), newValue: String(c.newValue),
  })));
}
