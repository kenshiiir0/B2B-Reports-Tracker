"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type IconName =
  | "home" | "revenue" | "tlb" | "billing" | "calls" | "invoice" | "feed" | "target" | "settings" | "plus" | "logout" | "menu" | "close" | "key" | "users" | "mail";
/** `match`: other paths that highlight this link (the "My view" page of a tracker whose link opens the team page). */
export type NavLink = { href: string; label: string; icon: IconName; match?: string[] };
export type NavSection = { title?: string; links: NavLink[] };

const PATHS: Record<IconName, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z" />,
  revenue: <><path d="M4 19V5" /><path d="M4 19h16" /><path d="m7 14 4-4 3 3 5-6" /></>,
  tlb: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>,
  billing: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18.5 20a6.5 6.5 0 0 0-3-5.5" /></>,
  calls: <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
  invoice: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  feed: <><path d="M4 5h16v11H8l-4 4V5Z" /><path d="M8 9h8M8 12h5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  logout: <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="m10 17-5-5 5-5" /><path d="M5 12h11" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  users: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /><path d="m17.5 3.5 1 1 2-2" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m10.8 12.2 8.7-8.7" /><path d="m18 5 2 2" /><path d="m15 8 2 2" /></>,
};

export function Icon({ name, className = "size-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

/**
 * The sidebar body: brand, optional primary action, grouped links, and the user card (passed in from the server).
 * Desktop: fixed dark column. Phone: a top bar whose menu button slides the same sidebar in.
 */
export function Sidebar({ sections, action, footer }: {
  sections: NavSection[]; action?: { href: string; label: string }; footer: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]); // close the phone menu after navigating

  // the link whose href is the longest prefix of the current path wins (/calls/new → Effective Calls)
  const all = sections.flatMap((s) => s.links);
  const active = all
    .flatMap((l) => [l.href, ...(l.match ?? [])].map((path) => ({ path, href: l.href })))
    .filter(({ path }) => pathname === path || pathname.startsWith(path + "/"))
    .sort((a, b) => b.path.length - a.path.length)[0]?.href;

  const brand = (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex size-9 items-center justify-center rounded-lg bg-teal-500 text-slate-950 shadow-sm">
        <Icon name="revenue" className="size-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-white">B2B Sales Tracker</span>
        <span className="block text-xs text-slate-400">Revenue · TLB · Billing · Calls</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* phone top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 md:hidden">
        {brand}
        <button
          type="button" onClick={() => setOpen(true)} aria-label="Open menu"
          className="rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Icon name="menu" />
        </button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-slate-950/50 md:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform duration-200",
          "md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          {brand}
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white md:hidden">
            <Icon name="close" />
          </button>
        </div>

        {action && (
          <div className="px-4 pb-2">
            <Link
              href={action.href}
              className="flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-3 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-teal-400"
            >
              <Icon name="plus" className="size-4" />
              {action.label}
            </Link>
          </div>
        )}

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
          {sections.map((s, i) => (
            <div key={s.title ?? i}>
              {s.title && <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{s.title}</p>}
              <ul className="space-y-0.5">
                {s.links.map((l) => {
                  const isActive = l.href === active;
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={isActive ? "page" : undefined}
                        className={[
                          "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                          isActive ? "bg-white/10 font-medium text-white" : "text-slate-300 hover:bg-white/5 hover:text-white",
                        ].join(" ")}
                      >
                        {isActive && <span className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-teal-400" />}
                        <span className={isActive ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"}>
                          <Icon name={l.icon} />
                        </span>
                        {l.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">{footer}</div>
      </aside>
    </>
  );
}
