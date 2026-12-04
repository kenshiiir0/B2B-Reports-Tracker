import { asc, desc, eq } from "drizzle-orm";
import { addAlias, deleteAlias, setExcludeUnsuccessfulCalls, setUserActive } from "@/app/actions";
import { Badge, Button, Card, CardHeader, Input, PageTitle, Select } from "@/components/ui";
import { db, s } from "@/db";
import { UNSUCCESSFUL_OUTCOMES } from "@/lib/config";
import { dateTime } from "@/lib/format";
import { requireRole } from "@/lib/rbac";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

export default async function SettingsPage() {
  const me = await requireRole("admin");
  const d = db();
  const [users, aliases, syncs, exclude] = await Promise.all([
    d.select().from(s.users).orderBy(asc(s.users.id)),
    d.select({ a: s.userAliases, rep: s.users.shortName }).from(s.userAliases)
      .innerJoin(s.users, eq(s.userAliases.userId, s.users.id)).orderBy(asc(s.users.shortName)),
    d.select({ l: s.syncLogs, by: s.users.shortName }).from(s.syncLogs)
      .leftJoin(s.users, eq(s.syncLogs.triggeredBy, s.users.id)).orderBy(desc(s.syncLogs.syncedAt)).limit(25),
    getSetting(SETTING_KEYS.excludeUnsuccessfulCalls, true),
  ]);
  const reps = users.filter((u) => u.role === "rep");
  const unmapped = [...new Set(syncs.flatMap((x) => x.l.unmappedSalespeople))].filter(
    (n) => !aliases.some((a) => a.a.zohoName.toLowerCase() === n.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageTitle title="Settings" />

      <Card>
        <CardHeader title="Zoho sales person → rep" description="Invoices are assigned to a rep by the Zoho “Sales Person” value. Adding an alias also re-assigns existing unmapped invoices." />
        <div className="p-5">
          {unmapped.length > 0 && (
            <p className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">
              Seen in recent syncs but not mapped: {unmapped.map((n) => <b key={n} className="mr-2">“{n}”</b>)}
            </p>
          )}
          <table className="data mb-4">
            <thead><tr><th>Zoho Sales Person</th><th>Rep</th><th /></tr></thead>
            <tbody>
              {aliases.map(({ a, rep }) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs">{a.zohoName}</td><td>{rep}</td>
                  <td className="text-right">
                    <form action={deleteAlias}><input type="hidden" name="id" value={a.id} /><Button variant="ghost" className="text-red-600">Remove</Button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={addAlias} className="flex flex-wrap items-end gap-2">
            <Input name="zohoName" placeholder="e.g. B2B | NEW REP" className="w-72" required />
            <Select name="userId" className="w-48" required defaultValue="">
              <option value="" disabled>Rep…</option>
              {reps.map((r) => <option key={r.id} value={r.id}>{r.shortName}</option>)}
            </Select>
            <Button>Add alias</Button>
          </form>
        </div>
      </Card>

      <Card>
        <CardHeader title="Effective Calls rule" />
        <form action={setExcludeUnsuccessfulCalls} className="flex flex-wrap items-center gap-4 p-5 text-sm">
          <span>
            Exclude <b>{UNSUCCESSFUL_OUTCOMES.join(", ")}</b> from Effective Calls:{" "}
            <Badge tone={exclude ? "green" : "slate"}>{exclude ? "Yes" : "No"}</Badge>
          </span>
          <input type="hidden" name="value" value={String(!exclude)} />
          <Button variant="outline">{exclude ? "Count all dial attempts" : "Exclude unsuccessful calls"}</Button>
        </form>
      </Card>

      <Card>
        <CardHeader title="Users" description="Seeded accounts. Deactivated users can't sign in." />
        <table className="data">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.shortName} <span className="text-slate-400">({u.fullName})</span></td>
                <td>{u.email}</td>
                <td><Badge tone={u.role === "admin" ? "teal" : u.role === "hr" ? "amber" : "slate"}>{u.role}</Badge></td>
                <td>{u.isActive ? <Badge tone="green">active</Badge> : <Badge tone="red">inactive</Badge>}</td>
                <td className="text-right">
                  {u.id !== me.id && (
                    <form action={setUserActive}>
                      <input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.isActive)} />
                      <Button variant="ghost">{u.isActive ? "Deactivate" : "Activate"}</Button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card>
        <CardHeader title="Sync history" />
        <div className="overflow-x-auto">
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
        </div>
      </Card>
    </div>
  );
}
