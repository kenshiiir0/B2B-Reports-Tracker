"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type IconName =
  | "home" | "revenue" | "tlb" | "billing" | "calls" | "invoice" | "feed" | "target" | "settings" | "plus" | "logout" | "menu" | "close" | "key" | "users" | "mail";
export type NavLink = { href: string; label: string; icon: IconName };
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

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-w-0 items-center gap-3 rounded-lg">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#bba6ff] text-[#292044]">
        <Icon name="revenue" className="size-6" />
      </span>
      <span className="text-base font-bold tracking-tight text-white">B2B Sales Tracker</span>
    </Link>
  );
}

export function Sidebar({ sections, action, footer }: {
  sections: NavSection[]; action?: { href: string; label: string }; footer: ReactNode;
}) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => drawer.current?.close();
  const openDrawer = () => {
    drawer.current?.showModal();
    closeButton.current?.focus();
  };

  useEffect(() => {
    drawer.current?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onResize = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  const active = sections.flatMap((section) => section.links)
    .filter(({ href }) => pathname === href || (
      href !== "/admin" && href !== "/me" && pathname.startsWith(href + "/")
    ))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const activeHref = active ?? (pathname.startsWith("/admin/reps/") ? "/admin/team" : undefined);

  const navigation = (mobile: boolean) => (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-5">
        <Brand />
        {mobile && (
          <button type="button" ref={closeButton} onClick={closeDrawer} aria-label="Close navigation" className="rounded-lg p-2 text-[#e1d9f0] hover:bg-white/10">
            <Icon name="close" />
          </button>
        )}
      </div>

      {action && (
        <div className="px-4 pt-4">
          <Link href={action.href} onClick={mobile ? closeDrawer : undefined}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#c4b1ff] px-4 text-sm font-bold text-[#241936] hover:bg-[#d7c8ff]">
            <Icon name="plus" className="size-4" />
            {action.label}
          </Link>
        </div>
      )}

      <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4">
        {sections.map((section, index) => (
          <div key={section.title ?? index}>
            {section.title && <p className="mb-1 px-3 text-[11px] font-bold tracking-[0.11em] text-[#c7badb] uppercase">{section.title}</p>}
            <ul className="space-y-0.5">
              {section.links.map((link) => {
                const selected = link.href === activeHref;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={mobile ? closeDrawer : undefined}
                      aria-current={selected ? (link.href === pathname ? "page" : "location") : undefined}
                      className={`group flex min-h-9 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${selected
                        ? "bg-[#b79cf8]/20 font-semibold text-white"
                        : "text-[#e4dbf0] hover:bg-white/10 hover:text-white"}`}
                    >
                      <Icon name={link.icon} className={`size-[18px] shrink-0 ${selected ? "text-[#d8c5ff]" : "text-[#baaccd] group-hover:text-white"}`} />
                      <span className="flex-1">{link.label}</span>
                      {selected && <span className="size-1.5 rounded-full bg-[#cdb7ff]" aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">{footer}</div>
    </>
  );

  return (
    <>
      <div className="workspace-sidebar sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 lg:hidden">
        <Brand />
        <button type="button" ref={menuButton} onClick={openDrawer} aria-label="Open navigation" aria-controls="mobile-navigation" aria-haspopup="dialog"
          className="flex size-11 items-center justify-center rounded-xl border border-white/20 text-white hover:bg-white/10">
          <Icon name="menu" />
        </button>
      </div>

      <aside className="workspace-sidebar sticky top-0 hidden h-dvh w-60 shrink-0 flex-col lg:flex xl:w-64">
        {navigation(false)}
      </aside>

      <dialog ref={drawer} id="mobile-navigation" aria-label="Navigation"
        className="workspace-sidebar fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(19rem,90vw)] max-w-none border-0 p-0 backdrop:bg-[#19122c]/60 open:flex open:flex-col"
        onClose={() => menuButton.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}>
        {navigation(true)}
      </dialog>
    </>
  );
}
