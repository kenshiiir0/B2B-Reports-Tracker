import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Badge, Card, PageTitle } from "@/components/ui";
import { db, s } from "@/db";
import { dateTime } from "@/lib/format";
import { requireSuperadmin } from "@/lib/rbac";

export default async function SentEmailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSuperadmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [mail] = await db().select().from(s.emailLogs).where(eq(s.emailLogs.id, id)).limit(1);
  if (!mail) notFound();

  const rows: [string, React.ReactNode][] = [
    ["Sent", mail.sentAt ? dateTime(mail.sentAt) : <span className="text-slate-400">not sent (tried {dateTime(mail.createdAt)})</span>],
    ["From", mail.fromAddress],
    ["To", mail.toAddresses.join(", ")],
    ["CC", mail.ccAddresses.length ? mail.ccAddresses.join(", ") : "none"],
    ["Status", <><Badge tone={mail.status === "sent" ? "green" : mail.status === "failed" ? "red" : "amber"}>{mail.status}</Badge>{mail.error && <span className="ml-2 text-red-700">{mail.error}</span>}</>],
  ];

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Sent Emails" title={mail.subject} action={<Link href="/admin/emails" className="text-sm font-medium text-teal-700 hover:underline">← All sent emails</Link>} />
      <Card>
        <dl className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-[6rem_1fr]">
          {rows.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium text-slate-500">{k}</dt><dd className="text-slate-900">{v}</dd></div>)}
        </dl>
      </Card>
      <Card className="overflow-hidden">
        {/* the exact HTML that was sent, isolated from the page (no scripts, no styles leaking) */}
        <iframe title="Email copy" srcDoc={mail.html} sandbox="" className="h-[900px] w-full border-0" />
      </Card>
    </div>
  );
}
