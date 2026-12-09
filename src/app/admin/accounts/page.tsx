import Link from "next/link";
import { asc } from "drizzle-orm";
import { CreateAccountForm } from "@/components/account-forms";
import { Badge, Card, CardHeader, PageTitle } from "@/components/ui";
import { db, s } from "@/db";
import { effectiveAccess, pagesFor, ROLE_DEFAULTS, ROLE_LABEL, ROLE_TONE } from "@/lib/access";
import { requireSuperadmin } from "@/lib/rbac";

export default async function AccountsPage() {
  const me = await requireSuperadmin();
  const users = await db().select().from(s.users).orderBy(asc(s.users.id));
  const now = new Date();

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Super admin" title="Manage Accounts" subtitle="Create accounts, set roles and choose which pages each person can open." />

      <Card>
        <CardHeader title="Accounts" description="Open an account to change its details, pages, password or status." />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Pages</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.filter((u) => u.role !== "hr" || u.isActive).map((u) => {
                const custom = u.role !== "superadmin" && (u.accessGrants.length > 0 || u.accessDenies.length > 0);
                const count = effectiveAccess(u.role, u.accessGrants, u.accessDenies).size;
                const locked = u.lockedUntil && new Date(u.lockedUntil) > now;
                return (
                  <tr key={u.id}>
                    <td>{u.shortName} <span className="text-slate-400">({u.fullName})</span>{u.id === me.id && <span className="ml-1 text-xs text-slate-400">· you</span>}</td>
                    <td>{u.email}</td>
                    <td><Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge></td>
                    <td>
                      {u.role === "superadmin" ? "All" : `${count} of ${pagesFor(u.role).length}`}
                      {custom && <span className="ml-2 text-xs text-amber-700">custom</span>}
                      {!custom && u.role !== "superadmin" && ROLE_DEFAULTS[u.role].length > 0 && <span className="ml-2 text-xs text-slate-400">role default</span>}
                    </td>
                    <td className="space-x-1">
                      {u.isActive ? <Badge tone="green">active</Badge> : <Badge tone="red">switched off</Badge>}
                      {locked && <Badge tone="red">locked</Badge>}
                      {u.mustChangePassword && <Badge tone="amber">temp password</Badge>}
                    </td>
                    <td className="text-right"><Link href={`/admin/accounts/${u.id}`} className="text-sm font-medium text-teal-700 hover:underline">Manage</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="New account" description="Gets a temporary password, shown once below. Reps also need their Zoho Sales Person so their invoices are counted." />
        <CreateAccountForm />
      </Card>
    </div>
  );
}
