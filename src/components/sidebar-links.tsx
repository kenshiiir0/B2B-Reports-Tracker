"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavLink = { href: string; label: string };

/** Highlights the link whose href is the longest prefix of the current path (so /calls/new beats /calls). */
export function SidebarLinks({ links }: { links: readonly NavLink[] }) {
  const pathname = usePathname();
  const active = links
    .filter((l) => pathname === l.href || pathname.startsWith(l.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="flex gap-1 overflow-x-auto text-sm md:flex-col md:overflow-visible">
      {links.map((l) => {
        const isActive = l.href === active;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive ? "page" : undefined}
            className={
              "whitespace-nowrap rounded-md px-3 py-2 " +
              (isActive ? "bg-brand/10 font-medium text-brand" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")
            }
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
