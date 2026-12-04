import Link from "next/link";
import { CallTable } from "@/components/call-table";
import { MonthPicker } from "@/components/month-picker";
import { Button, Card, PageTitle } from "@/components/ui";
import { callsForMonth } from "@/lib/calls";
import { parsePeriod, periodLabel, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function MyCalls({ searchParams }: { searchParams: Promise<{ ym?: string; logged?: string }> }) {
  const user = await requireRole("rep");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const rows = await callsForMonth(year, month, { userId: user.id });
  return (
    <div>
      <PageTitle
        title="My calls"
        subtitle={`${periodLabel(year, month)} · ${rows.length} logged`}
        action={<div className="flex gap-2"><MonthPicker value={ymString(year, month)} /><Link href="/calls/new"><Button>+ Log call</Button></Link></div>}
      />
      {sp.logged && <p className="mb-4 rounded-md bg-green-50 px-4 py-2 text-sm text-green-800">Call saved.</p>}
      <Card><CallTable rows={rows} /></Card>
    </div>
  );
}
