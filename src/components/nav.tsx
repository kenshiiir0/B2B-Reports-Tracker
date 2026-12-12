import Link from "next/link";
import { signOut } from "@/auth";
import { Icon, Sidebar, type NavLink, type NavSection } from "@/components/sidebar-links";
import { ROLE_LABEL, type PageKey } from "@/lib/access";
import { getCurrentUser } from "@/lib/rbac";

// Each person only gets links to pages they are allowed to open (lib/access.ts; checked again on every page).
// Tracker names follow the B2B SALES TRACKER sheet's blocks: REVENUE, TLB, BILLING EFFICIENCY, EFFECTIVE CALLS.
type Item = NavLink & { key: PageKey | PageKey[] };
const TEAM_TRACKERS: Item[] = [
  { key: "team.values", href: "/team/values", label: "Revenue", icon: "revenue" },
  { key: "team.tlb", href: "/team/tlb", label: "TLB & New Brands", icon: "tlb" },
  { key: "team.billing", href: "/team/billing", label: "Billing Efficiency", icon: "billing" },
  { key: "team.calls", href: "/team/calls", label: "Effective Calls", icon: "calls" },
];
const TEAM_RECORDS: Item[] = [
  { key: "admin.invoices", href: "/admin/invoices", label: "Invoices", icon: "invoice" },
  { key: "admin.calls", href: "/admin/calls", label: "Call feed", icon: "feed" },
];
const MY_TRACKERS: Item[] = [
  { key: "me.values", href: "/me/values", label: "Revenue", icon: "revenue" },
  { key: "me.tlb", href: "/me/tlb", label: "TLB & New Brands", icon: "tlb" },
  { key: "me.billing", href: "/me/billing", label: "Billing Efficiency", icon: "billing" },
  { key: "me.calls", href: "/calls", label: "Effective Calls", icon: "calls" },
  { key: "me.invoices", href: "/me/invoices", label: "Invoices", icon: "invoice" },
];

function sectionsFor(access: Set<PageKey>, superadmin: boolean): NavSection[] {
  const pick = (items: Item[]): NavLink[] =>
    items.filter((i) => [i.key].flat().some((k) => access.has(k))).map(({ href, label, icon }) => ({ href, label, icon }));
  const bothOverviews = access.has("admin.overview") && access.has("me.overview");
  const sections: NavSection[] = [
    { links: pick([
      { key: "admin.overview", href: "/admin", label: "Overview", icon: "home" },
      { key: "admin.team", href: "/admin/team", label: "Team", icon: "users" },
    ]) },
    { title: "My trackers", links: pick([
      { key: "me.overview", href: "/me", label: bothOverviews ? "My overview" : "Overview", icon: "home" },
      ...MY_TRACKERS,
    ]) },
    { title: "Team trackers", links: pick(TEAM_TRACKERS) },
    { title: "Team records", links: pick(TEAM_RECORDS) },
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

export async function Nav() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { role, shortName, access } = user;
  const initials = shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const footer = (
    <div className="flex items-center gap-1">
      <Link href="/account" title="My profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/10">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#473562] text-sm font-bold text-[#f0e5ff]">{initials}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-white">{shortName}</p>
          <p className="truncate text-xs text-[#d2c5e3]">{ROLE_LABEL[role]} · My profile</p>
        </div>
      </Link>
      <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
        <button title="Sign out" aria-label="Sign out" className="rounded-lg p-2 text-[#d2c5e3] hover:bg-white/10 hover:text-white">
          <Icon name="logout" />
        </button>
      </form>
    </div>
  );

  return (
    <Sidebar
      sections={sectionsFor(access, role === "superadmin")}
      action={access.has("me.calls") ? { href: "/calls/new", label: "Log a call" } : undefined}
      footer={footer}
    />
  );
}
