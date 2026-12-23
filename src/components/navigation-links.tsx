"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type IconName =
  | "home" | "revenue" | "tlb" | "billing" | "calls" | "invoice" | "feed" | "target" | "settings" | "logout" | "menu" | "close" | "key" | "users" | "mail";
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

export function Brand({ href = "/", tone = "light" }: { href?: string; tone?: "light" | "dark" }) {
  return (
    <Link href={href} className="inline-flex min-w-0 shrink-0 items-center gap-2 rounded-lg sm:gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon name="revenue" className="size-6" />
      </span>
      <span className={`text-sm font-bold tracking-tight sm:text-base ${tone === "dark" ? "text-white" : "text-ink"}`}>B2B Sales Tracker</span>
    </Link>
  );
}

export function WorkspaceNavigation({ sections, account }: {
  sections: NavSection[];
  account: ReactNode;
}) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => drawer.current?.close();

  useEffect(() => {
    drawer.current?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const matchingPath = pathname.startsWith("/admin/reps/") ? "/admin/team" : pathname;
  const activeHref = sections.flatMap((section) => section.links)
    .filter(({ href }) => matchingPath === href || (
      href !== "/admin" && href !== "/me" && href !== "/hospital" && matchingPath.startsWith(href + "/")
    ))
    .sort((first, second) => second.href.length - first.href.length)[0]?.href;
  const renderLinks = (links: NavLink[], mobile: boolean) => (
    <ul className="space-y-0.5">
      {links.map(({ href, label, icon }) => (
        <li key={href}>
          <Link href={href} onNavigate={mobile ? closeDrawer : undefined}
            aria-current={href === activeHref ? (href === pathname ? "page" : "location") : undefined}
            className="nav-menu-link">
            <Icon name={icon} className="size-4 shrink-0" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );

  const content = (mobile: boolean) => (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <Brand />
        {mobile && (
          <button type="button" ref={closeButton} onClick={closeDrawer} aria-label="Close navigation"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-slate-700 hover:bg-brand-soft">
            <Icon name="close" />
          </button>
        )}
      </div>
      <nav aria-label="Main navigation" className="workspace-navigation min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-3">
        {sections.map(({ title, links }) => (
          <div key={title ?? "primary"}>
            {title && <p className="mb-1 px-2.5 text-xs font-medium text-slate-600">{title}</p>}
            {renderLinks(links, mobile)}
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-line p-3"
        onClick={(event) => {
          if (mobile && event.target instanceof Element && event.target.closest("a")) closeDrawer();
        }}>
        {account}
      </div>
    </>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col border-r border-line bg-white lg:flex xl:w-56">
        {content(false)}
      </aside>
      <header className="sticky top-0 z-30 flex min-h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
        <button type="button" ref={menuButton} aria-label="Open navigation" aria-haspopup="dialog" aria-controls="workspace-drawer"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[#d4cfdf] bg-white px-2.5 text-sm font-semibold text-ink hover:bg-brand-soft"
          onClick={() => {
            drawer.current?.showModal();
            closeButton.current?.focus();
          }}>
          <Icon name="menu" />
          Menu
        </button>
        <Brand />
      </header>
      <dialog ref={drawer} id="workspace-drawer" aria-label="Workspace navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(17rem,90vw)] max-w-none border-r border-line bg-white p-0 backdrop:bg-shell/45 open:flex open:flex-col"
        onClose={() => menuButton.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}>
        {content(true)}
      </dialog>
    </>
  );
}
