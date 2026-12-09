import { Suspense } from "react";
import { InvoiceList } from "@/components/invoice-list";
import { MonthPicker } from "@/components/month-picker";
import { parsePage } from "@/components/pager";
import { RepFilterLoader } from "@/components/rep-filter-loader";
import { CardSkeleton } from "@/components/skeleton";
import { PageTitle } from "@/components/ui";
import { parsePeriod, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function AdminInvoices({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string; p?: string }> }) {
  await requirePage("admin.invoices");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const userId = sp.rep === "unmapped" ? "unmapped" : sp.rep ? Number(sp.rep) : undefined;
  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Records"
        title="Invoice drill-down"
        period={{ year, month }}
        action={
          <div className="flex gap-2">
            <Suspense fallback={<div className="h-9 w-48 animate-pulse rounded-md bg-slate-200" />}>
              <RepFilterLoader value={sp.rep ?? ""} extra={[{ value: "unmapped", label: "⚠ Unmapped sales person" }]} />
            </Suspense>
            <MonthPicker value={ymString(year, month)} />
          </div>
        }
      />
      <Suspense key={`${sp.ym}-${sp.rep}-${sp.p}`} fallback={<CardSkeleton rows={10} />}>
        <InvoiceList year={year} month={month} userId={userId} page={parsePage(sp.p)} path="/admin/invoices" query={sp} />
      </Suspense>
    </div>
  );
}
