import Link from "next/link";
import { auth, signOut } from "@/auth";
import { SidebarLinks } from "@/components/sidebar-links";

// Each role only gets links to pages it is allowed to open (route access itself is enforced in auth.ts).
const LINKS = {
  rep: [
    { href: "/me", label: "My Dashboard" },
    { href: "/calls/new", label: "Log Call" },
    { href: "/calls", label: "My Calls" },
  ],
  hr: [{ href: "/targets", label: "Targets" }],
  admin: [
    { href: "/admin", label: "Team Dashboard" },
    { href: "/admin/invoices", label: "Invoices" },
    { href: "/admin/calls", label: "Call Feed" },
    { href: "/targets", label: "Targets" },
    { href: "/admin/settings", label: "Settings" },
  ],
} as const;

export async function Nav() {
  const session = await auth();
  if (!session?.user) return null;
  const { role, shortName } = session.user;
  return (
    <aside className="border-b border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center gap-3 px-4 py-3 md:block md:py-5">
        <Link href="/" className="font-semibold text-brand">B2B Sales Tracker</Link>
      </div>
      <div className="px-2 pb-2 md:flex-1 md:px-3">
        <SidebarLinks links={LINKS[role]} />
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
