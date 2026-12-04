import Link from "next/link";
import { getMonthlyMetrics } from "@/lib/metrics";
import { periodLabel, ymString } from "@/lib/period";
import { InvoiceList } from "./invoice-list";
import { MonthPicker } from "./month-picker";
import { ActivityTable, KpiCards, NewBrandsTable, ValuesTable } from "./tracker";
import { Button, PageTitle } from "./ui";

export async function RepDashboard({ userId, name, year, month, isOwner }: {
  userId: number; name: string; year: number; month: number; isOwner: boolean;
}) {
  const m = (await getMonthlyMetrics(year, month, [userId])).get(userId)!;
  return (
    <div className="space-y-6">
      <PageTitle
        title={isOwner ? `Hi, ${name}` : `${name} — rep view`}
        subtitle={periodLabel(year, month)}
        action={
          <div className="flex items-center gap-2">
            <MonthPicker value={ymString(year, month)} />
            {isOwner && <Link href="/calls/new"><Button>+ Log call</Button></Link>}
          </div>
        }
      />
      <KpiCards m={m} />
      <ValuesTable m={m} editable={isOwner} year={year} month={month} />
      <ActivityTable m={m} />
      <NewBrandsTable m={m} />
      <InvoiceList year={year} month={month} userId={userId} title={isOwner ? "My hospital invoices" : "Invoices"} />
    </div>
  );
}
