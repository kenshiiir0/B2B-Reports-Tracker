import Link from "next/link";
import { auth, signOut } from "@/auth";
import { SidebarLinks } from "@/components/sidebar-links";
import { isTargetEditor } from "@/lib/target-editors";

// Each role only gets links to pages it is allowed to open (route access itself is enforced in auth.ts).
const TEAM_TRACKERS = [
  { href: "/team/values", label: "Values" },
  { href: "/team/tlb", label: "TLB & New Brands" },
  { href: "/team/billing", label: "Billing Efficiency" },
  { href: "/team/calls", label: "Effective Calls" },
];

const LINKS = {
  rep: [
    { href: "/me", label: "Overview" },
    { href: "/me/values", label: "Values" },
    { href: "/me/tlb", label: "TLB & New Brands" },
    { href: "/me/billing", label: "Billing Efficiency" },
    { href: "/calls", label: "Effective Calls" }, // calls list + "Add call"
    { href: "/me/invoices", label: "Invoices (Zoho)" },
  ],
  hr: [...TEAM_TRACKERS, { href: "/targets", label: "Targets" }],
  admin: [
    { href: "/admin", label: "Overview" },
    ...TEAM_TRACKERS,
    { href: "/admin/invoices", label: "Invoices" },
    { href: "/admin/calls", label: "Call Feed" },
    { href: "/targets", label: "Targets" },
    { href: "/admin/settings", label: "Settings" },
  ],
};

export async function Nav() {
  const session = await auth();
  if (!session?.user) return null;
  const { role, shortName, userId } = session.user;
  // the target editor gets Targets even as a rep (admin and HR already have it)
  const links = role === "rep" && isTargetEditor(userId) ? [...LINKS.rep, { href: "/targets", label: "Targets" }] : LINKS[role];
  return (
    <aside className="border-b border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center gap-3 px-4 py-3 md:block md:py-5">
        <Link href="/" className="font-semibold text-brand">B2B Sales Tracker</Link>
      </div>
      <div className="px-2 pb-2 md:flex-1 md:px-3">
        <SidebarLinks links={links} />
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm md:block md:space-y-2">
        <div className="text-slate-500">
          <span className="font-medium text-slate-700">{shortName}</span> · <span className="uppercase">{role}</span>
        </div>
        <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
          <button className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 md:-mx-2">Sign out</button>
        </form>
      </div>
    </aside>
  );
}
