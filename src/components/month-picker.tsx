"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function MonthPicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <input
      type="month"
      value={value}
      onChange={(e) => {
        const q = new URLSearchParams(params);
        q.set("ym", e.target.value);
        router.push(`${pathname}?${q}`);
      }}
      className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
    />
  );
}
