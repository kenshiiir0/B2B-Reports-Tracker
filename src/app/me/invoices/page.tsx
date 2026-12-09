import { Suspense } from "react";
import { InvoiceList } from "@/components/invoice-list";
import { parsePage } from "@/components/pager";
import { RepTitle } from "@/components/rep-dashboard";
import { CardSkeleton } from "@/components/skeleton";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

/** The rep's own Zoho Books invoices for the month (B2B channel, Void/Draft removed), 50 per page. */
export default async function MyInvoices({ searchParams }: { searchParams: Promise<{ ym?: string; p?: string }> }) {
  const user = await requirePage("me.invoices");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  return (
    <div className="space-y-6">
      <RepTitle title="Invoices (Zoho Books)" eyebrow="Records" year={year} month={month} />
      <Suspense key={`${sp.ym}-${sp.p}`} fallback={<CardSkeleton rows={8} />}>
        <InvoiceList year={year} month={month} userId={user.id} title="My invoices" page={parsePage(sp.p)} path="/me/invoices" query={sp} />
      </Suspense>
    </div>
  );
}
