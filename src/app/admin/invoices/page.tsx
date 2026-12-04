import { InvoiceList } from "@/components/invoice-list";
import { MonthPicker } from "@/components/month-picker";
import { RepFilter } from "@/components/rep-filter";
import { PageTitle } from "@/components/ui";
import { activeReps } from "@/lib/metrics";
import { parsePeriod, periodLabel, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function AdminInvoices({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const reps = await activeReps();
  const userId = sp.rep === "unmapped" ? "unmapped" : sp.rep ? Number(sp.rep) : undefined;
  return (
    <div className="space-y-6">
      <PageTitle
        title="Invoice drill-down"
        subtitle={periodLabel(year, month)}
        action={<div className="flex gap-2"><RepFilter reps={reps} value={sp.rep ?? ""} extra={[{ value: "unmapped", label: "⚠ Unmapped sales person" }]} /><MonthPicker value={ymString(year, month)} /></div>}
      />
      <InvoiceList year={year} month={month} userId={userId} />
    </div>
  );
}
