import Link from "next/link";
import { auth, signOut } from "@/auth";
import { Icon, Sidebar, type NavLink, type NavSection } from "@/components/sidebar-links";
import type { Role } from "@/db/schema";
import { isTargetEditor } from "@/lib/target-editors";

// Each role only gets links to pages it is allowed to open (route access itself is enforced in auth.ts).
// Tracker names follow the B2B SALES TRACKER sheet's blocks: REVENUE, TLB, BILLING EFFICIENCY, EFFECTIVE CALLS.
const TEAM_TRACKERS: NavLink[] = [
  { href: "/team/values", label: "Revenue", icon: "revenue" },
  { href: "/team/tlb", label: "TLB & New Brands", icon: "tlb" },
  { href: "/team/billing", label: "Billing Efficiency", icon: "billing" },
  { href: "/team/calls", label: "Effective Calls", icon: "calls" },
];
const TARGETS: NavLink = { href: "/targets", label: "Targets", icon: "target" };

function sectionsFor(role: Role, targetEditor: boolean): NavSection[] {
  if (role === "admin") {
    return [
      { links: [{ href: "/admin", label: "Overview", icon: "home" }] },
      { title: "Team trackers", links: TEAM_TRACKERS },
      { title: "Records", links: [
        { href: "/admin/invoices", label: "Invoices", icon: "invoice" },
        { href: "/admin/calls", label: "Call Feed", icon: "feed" },
      ] },
      { title: "Setup", links: [TARGETS, { href: "/admin/settings", label: "Settings", icon: "settings" }] },
    ];
  }
  return [
    { links: [{ href: "/me", label: "Overview", icon: "home" }] },
    { title: "My trackers", links: [
      { href: "/me/values", label: "Revenue", icon: "revenue" },
      { href: "/me/tlb", label: "TLB & New Brands", icon: "tlb" },
      { href: "/me/billing", label: "Billing Efficiency", icon: "billing" },
      { href: "/calls", label: "Effective Calls", icon: "calls" },
    ] },
    { title: "Records", links: [{ href: "/me/invoices", label: "Invoices (Zoho)", icon: "invoice" }] },
    // the target editor gets Targets even as a rep (admins already have it)
    ...(targetEditor ? [{ title: "Setup", links: [TARGETS] }] : []),
  ];
}

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", hr: "HR (unused)", rep: "Sales rep" };

export async function Nav() {
  const session = await auth();
  if (!session?.user) return null;
  const { role, shortName, userId } = session.user;
  const initials = shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const footer = (
    <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white">{initials}</span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium text-white">{shortName}</p>
        <p className="text-xs text-slate-400">{ROLE_LABEL[role]}</p>
      </div>
      <Link href="/account/password" title="Change password" aria-label="Change password" className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white">
        <Icon name="key" />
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
      sections={sectionsFor(role, isTargetEditor(userId))}
      action={role === "rep" ? { href: "/calls/new", label: "Log a call" } : undefined}
      footer={footer}
    />
  );
}
