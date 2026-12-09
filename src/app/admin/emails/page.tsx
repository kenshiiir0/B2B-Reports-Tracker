import Link from "next/link";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { EmailSettingsForm, SendButtons } from "@/components/email-controls";
import { Badge, Card, CardHeader, PageTitle } from "@/components/ui";
import { db, s } from "@/db";
import { ROLE_LABEL } from "@/lib/access";
import { AUTO_SYNC_LABEL, PROGRESS_EMAIL_LABEL } from "@/lib/auto-sync";
import { dateTime } from "@/lib/format";
import { mailConfigured, mailFrom } from "@/lib/mailer";
import { getEmailSettings } from "@/lib/progress-email";
import { requireSuperadmin } from "@/lib/rbac";

export const maxDuration = 60; // Send now / test may sync Zoho first

const KIND: Record<string, string> = { manual: "Sent by hand", test: "Test" };
const STATUS_TONE = { sent: "green", failed: "red", sending: "amber" } as const;

export default async function SentEmailsPage() {
  await requireSuperadmin();
  const d = db();
  const [settings, people, logs] = await Promise.all([
    getEmailSettings(),
    d.select({ id: s.users.id, name: s.users.shortName, fullName: s.users.fullName, email: s.users.email, workEmail: s.users.workEmail, role: s.users.role })
      .from(s.users).where(eq(s.users.isActive, true)).orderBy(asc(s.users.id)),
    d.select({
      id: s.emailLogs.id, createdAt: s.emailLogs.createdAt, sentAt: s.emailLogs.sentAt, kind: s.emailLogs.kind, slot: s.emailLogs.slot,
      subject: s.emailLogs.subject, to: s.emailLogs.toAddresses, cc: s.emailLogs.ccAddresses, status: s.emailLogs.status, error: s.emailLogs.error,
      triggeredBy: s.emailLogs.triggeredBy,
    }).from(s.emailLogs).orderBy(desc(s.emailLogs.createdAt)).limit(200),
  ]);
  const senderIds = [...new Set(logs.map((l) => l.triggeredBy).filter((x): x is number => x != null))];
  const senders = senderIds.length
    ? new Map((await d.select({ id: s.users.id, name: s.users.shortName }).from(s.users).where(inArray(s.users.id, senderIds))).map((u) => [u.id, u.name]))
    : new Map<number, string>();
  const nameOf = new Map(people.flatMap((p) => [[p.email, p.name], [p.workEmail ?? p.email, p.name]] as [string, string][]));
  const who = (list: string[]) => list.map((e) => nameOf.get(e) ?? e).join(", ");
  const kindLabel = (k: string, slot: string | null) => (k === "scheduled" ? `Scheduled ${slot?.slice(11) === "12:00" ? "12:00 nn" : "4:00 pm"}` : KIND[k] ?? k);

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Super admin" title="Sent Emails" subtitle={`The progress email to the admins at ${PROGRESS_EMAIL_LABEL} (Manila), and a copy of every email sent.`} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Schedule and recipients"
            description={<>
              {settings.enabled ? <Badge tone="green">switched on</Badge> : <Badge tone="slate">switched off</Badge>}{" "}
              Zoho sync at {AUTO_SYNC_LABEL}, email 5 minutes later.{" "}
              {mailConfigured() ? <>Sent from <b>{mailFrom()}</b> (Zoho Mail).</> : <span className="text-red-700">Email is not set up: the Zoho Mail sign-in is missing.</span>}
            </>}
          />
          <EmailSettingsForm
            people={people.map((p) => ({ id: p.id, name: p.name, email: p.workEmail || p.email, role: ROLE_LABEL[p.role] }))}
            toUserIds={settings.toUserIds} ccUserIds={settings.ccUserIds} enabled={settings.enabled}
          />
        </Card>
        <Card>
          <CardHeader title="Send it yourself" description="Check the layout with a test (only to you), or send the current numbers to everyone outside the schedule." />
          <div className="border-b border-slate-100 px-5 py-4">
            <Link href="/admin/emails/preview" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:underline">Preview the next email →</Link>
            <p className="mt-1 text-xs text-slate-500">What the next automatic email looks like with today&apos;s numbers, and who gets it. Nothing is sent.</p>
          </div>
          <SendButtons />
        </Card>
      </div>

      <Card>
        <CardHeader title="History" description="Newest first. Open one to see exactly what was sent." />
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>When</th><th>Type</th><th>Subject</th><th>To</th><th>CC</th><th>Status</th><th /></tr></thead>
            <tbody>
              {logs.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No emails yet.</td></tr>}
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{dateTime(l.sentAt ?? l.createdAt)}</td>
                  <td className="whitespace-nowrap">{kindLabel(l.kind, l.slot)}{l.triggeredBy && senders.get(l.triggeredBy) ? <span className="text-slate-400"> · {senders.get(l.triggeredBy)}</span> : null}</td>
                  <td className="max-w-xs truncate" title={l.subject}>{l.subject}</td>
                  <td>{who(l.to)}</td>
                  <td>{l.cc.length ? who(l.cc) : <span className="text-slate-400">none</span>}</td>
                  <td>
                    <Badge tone={STATUS_TONE[l.status as keyof typeof STATUS_TONE] ?? "slate"}>{l.status}</Badge>
                    {l.error && <p className="mt-1 max-w-xs text-xs text-red-700">{l.error}</p>}
                  </td>
                  <td className="text-right"><Link href={`/admin/emails/${l.id}`} className="text-sm font-medium text-teal-700 hover:underline">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
