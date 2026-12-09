import Link from "next/link";
import { inArray } from "drizzle-orm";
import { Badge, Card, PageTitle } from "@/components/ui";
import { db, s } from "@/db";
import { dateTime } from "@/lib/format";
import { mailConfigured, mailFrom } from "@/lib/mailer";
import { buildProgressEmail, getEmailSettings, nextEmailSlot, recipients } from "@/lib/progress-email";
import { requireSuperadmin } from "@/lib/rbac";
import { lastSuccessfulSync } from "@/lib/sync";

/** Preview of the next automatic progress email: built from the numbers as they are now. Nothing is sent or logged. */
export default async function EmailPreviewPage() {
  await requireSuperadmin();
  const settings = await getEmailSettings();
  const next = nextEmailSlot();
  const [last, { to, cc }] = await Promise.all([lastSuccessfulSync(), recipients(settings)]);
  const mail = await buildProgressEmail({ slot: next.slot, syncedAt: last ? new Date(last.syncedAt) : null });

  const ids = [...settings.toUserIds, ...settings.ccUserIds];
  const people = ids.length
    ? await db().select({ name: s.users.shortName, email: s.users.email, workEmail: s.users.workEmail }).from(s.users).where(inArray(s.users.id, ids))
    : [];
  const nameOf = new Map(people.map((p) => [p.workEmail || p.email, p.name]));
  const list = (a: string[]) => (a.length ? a.map((e) => `${nameOf.get(e) ?? ""} <${e}>`.trim()).join(", ") : <span className="text-slate-400">none</span>);

  const rows: [string, React.ReactNode][] = [
    ["Sends", <>
      {settings.enabled
        ? <><b>{next.today ? "Today" : "Tomorrow"}, {next.label}</b> <Badge tone="green">switched on</Badge></>
        : <><span className="text-slate-500">Not automatically</span> <Badge tone="slate">switched off</Badge> <span className="text-xs text-slate-500">(turn on &quot;Send automatically&quot; on Sent Emails)</span></>}
    </>],
    ["From", mailConfigured() ? mailFrom() : <span className="text-red-700">not set up: the Zoho Mail sign-in is missing</span>],
    ["To", list(to)],
    ["CC", list(cc)],
    ["Subject", mail.subject],
  ];

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Sent Emails" title="Preview of the next email"
        subtitle="Built just now from the current numbers. Nothing is sent. The real email syncs Zoho Books first, so its numbers can be a little newer."
        action={<Link href="/admin/emails" className="text-sm font-medium text-teal-700 hover:underline">← Sent Emails</Link>} />
      <Card>
        <dl className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-[6rem_1fr]">
          {rows.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium text-slate-500">{k}</dt><dd className="text-slate-900">{v}</dd></div>)}
        </dl>
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Last Zoho sync: {last ? dateTime(last.syncedAt) : "never"}.</p>
      </Card>
      <Card className="overflow-hidden">
        <iframe title="Email preview" srcDoc={mail.html} sandbox="" className="h-[900px] w-full border-0" />
      </Card>
    </div>
  );
}
