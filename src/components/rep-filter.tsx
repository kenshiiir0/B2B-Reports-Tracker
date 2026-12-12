"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "./ui";

export function RepFilter({ reps, value, extra = [], allLabel = "All reps", noAll }: {
  reps: { id: number; shortName: string }[]; value: string; extra?: { value: string; label: string }[]; allLabel?: string; noAll?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      value={value}
      aria-label="Filter by sales rep"
      className="w-48"
      onChange={(e) => {
        const q = new URLSearchParams(params);
        if (e.target.value) q.set("rep", e.target.value);
        else q.delete("rep");
        q.delete("p");
        router.push(`${pathname}?${q}`);
      }}
    >
      {!noAll && <option value="">{allLabel}</option>}
      {reps.map((r) => <option key={r.id} value={r.id}>{r.shortName}</option>)}
      {extra.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
    </Select>
  );
}
