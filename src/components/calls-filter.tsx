"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UNSUCCESSFUL_OUTCOMES } from "@/lib/config";
import { Select } from "./ui";

/** Effective Calls pages: count only successful calls (default) or every dial attempt. Kept in the URL as ?calls=all. */
export function CallsFilter({ all }: { all: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      value={all ? "all" : ""}
      className="w-56"
      title={`Effective calls exclude ${UNSUCCESSFUL_OUTCOMES.join(", ")}`}
      onChange={(e) => {
        const q = new URLSearchParams(params);
        if (e.target.value) q.set("calls", e.target.value);
        else q.delete("calls");
        q.delete("p");
        router.push(`${pathname}?${q}`);
      }}
    >
      <option value="">Effective calls only</option>
      <option value="all">All dial attempts</option>
    </Select>
  );
}
