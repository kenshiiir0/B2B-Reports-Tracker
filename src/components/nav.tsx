import Link from "next/link";
import { auth, signOut } from "@/auth";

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
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="font-semibold text-brand">B2B Sales Tracker</Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {LINKS[role].map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-slate-500">{shortName} · <span className="uppercase">{role}</span></span>
          <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
            <button className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100">Sign out</button>
          </form>
        </div>
      </div>
    </header>
  );
}
