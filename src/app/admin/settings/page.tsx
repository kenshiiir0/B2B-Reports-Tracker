import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { addAlias, deleteAlias, setUserActive } from "@/app/actions";
import { ConfirmForm } from "@/components/confirm";
import { Badge, Button, Card, CardHeader, Input, PageTitle, ReportScroll, Select } from "@/components/ui";
import { db, s } from "@/db";
import { dateTime } from "@/lib/format";
import { roleLabel, ROLE_TONE } from "@/lib/access";
import { requirePage } from "@/lib/rbac";

export default async function SettingsPage() {
  const me = await requirePage("admin.settings");
  const d = db();
  const [users, aliases, syncs] = await d.batch([
    d.select().from(s.users).orderBy(asc(s.users.id)),
    d.select({ a: s.userAliases, rep: s.users.shortName }).from(s.userAliases)
      .innerJoin(s.users, eq(s.userAliases.userId, s.users.id)).orderBy(asc(s.users.shortName)),
    d.select({ l: s.syncLogs, by: s.users.shortName }).from(s.syncLogs)
      .leftJoin(s.users, eq(s.syncLogs.triggeredBy, s.users.id)).orderBy(desc(s.syncLogs.syncedAt)).limit(25),
  ]);
  const reps = users.filter((u) => u.isRep);
  const unmapped = [...new Set(syncs.flatMap((x) => x.l.unmappedSalespeople))].filter(
    (n) => !aliases.some((a) => a.a.zohoName.toLowerCase() === n.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageTitle title="Settings" eyebrow="Setup" subtitle="Zoho sales person mapping, user accounts and sync history." />

      <Card>
        <CardHeader title="Zoho sales person → rep" description="Invoices are assigned to a rep by the Zoho “Sales Person” value. Adding an alias also re-assigns existing unmapped invoices." />
        <div className="p-5">
          {unmapped.length > 0 && (
            <p className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">
              Seen in recent syncs but not mapped: {unmapped.map((n) => <b key={n} className="mr-2">“{n}”</b>)}
            </p>
          )}
          <ReportScroll label="Zoho rep aliases" className="mb-4">
          <table className="data">
            <thead><tr><th>Zoho Sales Person</th><th>Rep</th><th /></tr></thead>
            <tbody>
              {aliases.map(({ a, rep }) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs">{a.zohoName}</td><td>{rep}</td>
                  <td className="text-right">
                    <ConfirmForm action={deleteAlias} tone="danger" title={`Remove the alias "${a.zohoName}"?`}
                      message={<>Invoices from this Zoho Sales Person will no longer be linked to <b>{rep}</b> on the next sync.</>}
                      confirmLabel="Yes, remove" success={`Alias "${a.zohoName}" removed.`}>
                      <input type="hidden" name="id" value={a.id} /><Button variant="ghost" className="text-red-600">Remove</Button>
                    </ConfirmForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </ReportScroll>
          <ConfirmForm action={addAlias} showChanges className="flex flex-wrap items-end gap-2" title="Add this alias?"
            message="Invoices with this Zoho Sales Person will count for the rep you picked, including ones already synced." confirmLabel="Yes, add" success="Alias added.">
            <Input name="zohoName" aria-label="Zoho Sales Person" placeholder="e.g. B2B | NEW REP" className="w-72" required />
            <Select name="userId" aria-label="Rep" className="w-48" required defaultValue="">
              <option value="" disabled>Rep…</option>
              {reps.map((r) => <option key={r.id} value={r.id}>{r.shortName}</option>)}
            </Select>
            <Button>Add alias</Button>
          </ConfirmForm>
        </div>
      </Card>

      <Card>
        <CardHeader title="Users" description="Deactivated users can't sign in." action={me.role === "superadmin" ? <Link href="/admin/accounts" className="text-sm font-medium text-teal-700 hover:underline">Manage Accounts →</Link> : undefined} />
        <ReportScroll label="User accounts">
        <table className="data">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.shortName} <span className="text-slate-400">({u.fullName})</span></td>
                <td>{u.email}</td>
                <td><Badge tone={ROLE_TONE[u.role]}>{roleLabel(u.role, u.isRep)}</Badge></td>
                <td>{u.isActive ? <Badge tone="green">active</Badge> : <Badge tone="red">inactive</Badge>}</td>
                <td className="text-right">
                  {u.id !== me.id && (u.role !== "superadmin" || me.role === "superadmin") && (
                    <ConfirmForm action={setUserActive} tone={u.isActive ? "danger" : "primary"}
                      title={`${u.isActive ? "Deactivate" : "Activate"} ${u.shortName}?`}
                      message={u.isActive ? "They can no longer sign in. Their data stays." : "They can sign in again."}
                      confirmLabel={u.isActive ? "Yes, deactivate" : "Yes, activate"} success={`${u.shortName} ${u.isActive ? "deactivated" : "activated"}.`}>
                      <input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.isActive)} />
                      <Button variant="ghost">{u.isActive ? "Deactivate" : "Activate"}</Button>
                    </ConfirmForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </ReportScroll>
      </Card>

      <Card>
        <CardHeader title="Sync history" />
        <ReportScroll label="Zoho sync history">
          <table className="data">
            <thead><tr><th>When</th><th>By</th><th>Mode</th><th>Range</th><th className="num">Fetched</th><th className="num">Upserted</th><th className="num">Skipped</th><th>Status</th></tr></thead>
            <tbody>
              {syncs.map(({ l, by }) => (
                <tr key={l.id}>
                  <td>{dateTime(l.syncedAt)}</td><td>{by ?? "—"}</td><td>{l.mode}</td>
                  <td>{l.rangeStart ? `${l.rangeStart} → ${l.rangeEnd}` : "—"}</td>
                  <td className="num">{l.invoicesFetched}</td><td className="num">{l.invoicesUpserted}</td><td className="num">{l.invoicesSkipped}</td>
                  <td className="!whitespace-normal">
                    <Badge tone={l.status === "success" ? "green" : l.status === "error" ? "red" : "amber"}>{l.status}</Badge>
                    {l.errorMessage && <span className="ml-2 text-xs text-slate-500">{l.errorMessage}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ReportScroll>
      </Card>
    </div>
  );
}
