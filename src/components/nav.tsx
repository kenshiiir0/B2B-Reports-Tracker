import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/auth";
import { Icon, Sidebar, type IconName, type NavLink, type NavSection } from "@/components/sidebar-links";
import { ScopeSwitch } from "@/components/scope-switch";
import { ROLE_LABEL, type PageKey } from "@/lib/access";
import { getCurrentUser } from "@/lib/rbac";

// Each person only gets links to pages they are allowed to open (lib/access.ts; checked again on every page).
// Tracker names follow the B2B SALES TRACKER sheet's blocks: REVENUE, TLB, BILLING EFFICIENCY, EFFECTIVE CALLS.
// One "Trackers" list: a link opens the team page when the person may see it, else their own page.
// Someone who may see both switches with the Team view / My view control at the top of the page (ScopeBar).
type Side = { key: PageKey; href: string };
type Tracker = { label: string; icon: IconName; team?: Side; my?: Side };
export const TRACKERS: Tracker[] = [
  { label: "Overview", icon: "home", team: { key: "admin.overview", href: "/admin" }, my: { key: "me.overview", href: "/me" } },
  { label: "Team", icon: "users", team: { key: "admin.team", href: "/admin/team" } },
  { label: "Revenue", icon: "revenue", team: { key: "team.values", href: "/team/values" }, my: { key: "me.values", href: "/me/values" } },
  { label: "TLB & New Brands", icon: "tlb", team: { key: "team.tlb", href: "/team/tlb" }, my: { key: "me.tlb", href: "/me/tlb" } },
  { label: "Billing Efficiency", icon: "billing", team: { key: "team.billing", href: "/team/billing" }, my: { key: "me.billing", href: "/me/billing" } },
  { label: "Effective Calls", icon: "calls", team: { key: "team.calls", href: "/team/calls" }, my: { key: "me.calls", href: "/calls" } },
  { label: "Invoices", icon: "invoice", team: { key: "admin.invoices", href: "/admin/invoices" }, my: { key: "me.invoices", href: "/me/invoices" } },
  { label: "Call Feed", icon: "feed", team: { key: "admin.calls", href: "/admin/calls" } },
];

function trackerLinks(access: Set<PageKey>): NavLink[] {
  return TRACKERS.flatMap((t) => {
    const team = t.team && access.has(t.team.key) ? t.team : undefined;
    const my = t.my && access.has(t.my.key) ? t.my : undefined;
    const main = team ?? my;
    if (!main) return [];
    return [{ href: main.href, label: t.label, icon: t.icon, match: team && my ? [my.href] : undefined }];
  });
}

/** Pairs [team page, my page] this person may open both sides of (for the Team view / My view switch). */
export function scopePairs(access: Set<PageKey>): [string, string][] {
  return TRACKERS.flatMap((t) =>
    t.team && t.my && access.has(t.team.key) && access.has(t.my.key) ? [[t.team.href, t.my.href] as [string, string]] : []);
}

function sectionsFor(access: Set<PageKey>, superadmin: boolean): NavSection[] {
  const pick = (items: (NavLink & { key: PageKey | PageKey[] })[]): NavLink[] =>
    items.filter((i) => [i.key].flat().some((k) => access.has(k))).map(({ href, label, icon }) => ({ href, label, icon }));
  const sections: NavSection[] = [
    { title: "Trackers", links: trackerLinks(access) },
    { title: "Setup", links: [
      ...pick([
        { key: ["targets.view", "targets.edit"], href: "/targets", label: "Targets", icon: "target" },
        { key: "admin.settings", href: "/admin/settings", label: "Settings", icon: "settings" },
      ]),
      ...(superadmin ? [
        { href: "/admin/accounts", label: "Manage Accounts", icon: "users" } as NavLink,
        { href: "/admin/emails", label: "Sent Emails", icon: "mail" } as NavLink,
      ] : []),
    ] },
  ];
  return sections.filter((sec) => sec.links.length > 0);
}

/** Team view / My view switch above the page, only on trackers where this person may see both. */
export async function ScopeBar() {
  const user = await getCurrentUser();
  if (!user) return null;
  const pairs = scopePairs(user.access);
  if (!pairs.length) return null;
  return (
    <Suspense fallback={null}>
      <ScopeSwitch pairs={pairs} />
    </Suspense>
  );
}

export async function Nav() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { role, shortName, access } = user;
  const initials = shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const footer = (
    <div className="flex items-center gap-1">
      <Link href="/account" title="My profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/10">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white">{initials}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-white">{shortName}</p>
          <p className="truncate text-xs text-slate-400">{ROLE_LABEL[role]} · My profile</p>
        </div>
      </Link>
      <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
        <button title="Sign out" aria-label="Sign out" className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white">
          <Icon name="logout" />
        </button>
      </form>
    </div>
  );

  return (
    <Sidebar
      sections={sectionsFor(access, role === "superadmin")}
      footer={footer}
    />
  );
}
