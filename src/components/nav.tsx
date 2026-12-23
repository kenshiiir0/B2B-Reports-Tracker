import Link from "next/link";
import { signOut } from "@/auth";
import { Icon, WorkspaceNavigation, type NavLink, type NavSection } from "@/components/navigation-links";
import { roleLabel, type PageKey } from "@/lib/access";
import { getCurrentUser } from "@/lib/rbac";

// Each person only gets links to pages they are allowed to open (lib/access.ts; checked again on every page).
// Tracker names follow the B2B SALES TRACKER sheet's blocks: REVENUE, TLB, BILLING EFFICIENCY, EFFECTIVE CALLS.
type Item = NavLink & { key: PageKey | PageKey[] };
const TEAM_REPORTS: Item[] = [
  { key: "team.values", href: "/team/values", label: "Revenue", icon: "revenue" },
  { key: "team.tlb", href: "/team/tlb", label: "TLB & New Brands", icon: "tlb" },
  { key: "team.billing", href: "/team/billing", label: "Billing Efficiency", icon: "billing" },
  { key: "team.calls", href: "/team/calls", label: "Effective Calls", icon: "calls" },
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
  const hasTeamOverview = access.has("admin.overview");
  const sections: NavSection[] = [
    { links: pick([
      { key: hasTeamOverview ? "admin.overview" : "me.overview", href: hasTeamOverview ? "/admin" : "/me", label: "Overview", icon: "home" },
      { key: "admin.team", href: "/admin/team", label: "Team", icon: "users" },
      { key: ["targets.view", "targets.edit"], href: "/targets", label: "Targets", icon: "target" },
    ]) },
    { title: "My trackers", links: pick(hasTeamOverview ? [
      { key: "me.overview", href: "/me", label: "My performance", icon: "revenue" },
      ...MY_TRACKERS,
    ] : MY_TRACKERS) },
    { title: "Team reports", links: pick(TEAM_REPORTS) },
    { title: "Hospital Division", links: pick([
      { key: "hospital.view", href: "/hospital", label: "Overview", icon: "home" },
      { key: "hospital.view", href: "/hospital/telesales", label: "TeleSales Leaderboard", icon: "users" },
      { key: "hospital.view", href: "/hospital/revenue", label: "Revenue", icon: "revenue" },
      { key: "hospital.view", href: "/hospital/tlb", label: "TLB", icon: "tlb" },
      { key: "hospital.view", href: "/hospital/billing", label: "Billing Efficiency", icon: "billing" },
      { key: "hospital.view", href: "/hospital/invoices", label: "Invoices", icon: "invoice" },
    ]) },
    { title: "Admin", links: [
      ...pick([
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
  const { role, isRep, shortName, access } = user;
  const initials = shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <WorkspaceNavigation
      sections={sectionsFor(access, role === "superadmin")}
      account={
        <div className="flex min-w-0 items-center gap-1">
          <Link href="/account" aria-label="My profile" className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1.5 hover:bg-canvas">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-soft text-xs font-bold text-brand-hover">{initials}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{shortName}</span>
              <span className="block truncate text-xs text-slate-600">{roleLabel(role, isRep)}</span>
            </span>
          </Link>
          <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
            <button type="submit" title="Sign out" aria-label="Sign out"
              className="grid size-9 place-items-center rounded-md border border-[#d4cfdf] bg-white text-slate-700 hover:bg-brand-soft hover:text-ink">
              <Icon name="logout" className="size-4" />
            </button>
          </form>
        </div>
      }
    />
  );
}
