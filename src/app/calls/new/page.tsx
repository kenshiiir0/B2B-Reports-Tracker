import Link from "next/link";
import { asc } from "drizzle-orm";
import { logCall } from "@/app/actions";
import { CallForm } from "@/components/call-form";
import { Card, PageTitle } from "@/components/ui";
import { db, s } from "@/db";
import { requirePage } from "@/lib/rbac";

export default async function NewCallPage() {
  await requirePage("me.calls");
  const customers = await db()
    .select({ customerId: s.customers.customerId, customerName: s.customers.customerName, city: s.customers.city })
    .from(s.customers)
    .orderBy(asc(s.customers.customerName));
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle title="Log a call" eyebrow="Effective Calls" subtitle={<Link href="/calls" className="text-brand hover:underline">← Back to Effective Calls</Link>} />
      <Card className="p-5 sm:p-7"><CallForm customers={customers} action={logCall} /></Card>
    </div>
  );
}
