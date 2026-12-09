"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * "Team view | My view" at the top of a tracker page, for people who may open both versions
 * (an admin who also sells). Shown only on the exact team/my pages; keeps the selected month (?ym=).
 */
export function ScopeSwitch({ pairs }: { pairs: [string, string][] }) {
  const pathname = usePathname();
  const ym = useSearchParams().get("ym");
  const pair = pairs.find(([team, my]) => pathname === team || pathname === my);
  if (!pair) return null;
  const q = ym ? `?ym=${encodeURIComponent(ym)}` : "";
  const options = [
    { href: pair[0], label: "Team view" },
    { href: pair[1], label: "My view" },
  ];
  return (
    <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
      <span className="font-medium">View</span>
      <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-slate-50 p-0.5">
        {options.map((o) => {
          const on = pathname === o.href;
          return (
            <Link
              key={o.href}
              href={o.href + q}
              aria-current={on ? "page" : undefined}
              className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                on ? "bg-white text-[#0B7FB0] shadow-sm ring-1 ring-[#1EA0DA]/30" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {o.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
