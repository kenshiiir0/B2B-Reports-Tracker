import { CallTable } from "@/components/call-table";
import { MonthPicker } from "@/components/month-picker";
import { RepFilter } from "@/components/rep-filter";
import { Card, PageTitle } from "@/components/ui";
import { callsForMonth } from "@/lib/calls";
import { activeReps } from "@/lib/metrics";
import { parsePeriod, periodLabel, ymString } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function CallFeed({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string }> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const reps = await activeReps();
  const rows = await callsForMonth(year, month, { userId: sp.rep ? Number(sp.rep) : undefined });
  return (
    <div>
      <PageTitle
        title="Call remarks feed"
        subtitle={`${periodLabel(year, month)} · ${rows.length} calls`}
        action={<div className="flex gap-2"><RepFilter reps={reps} value={sp.rep ?? ""} /><MonthPicker value={ymString(year, month)} /></div>}
      />
      <Card><CallTable rows={rows} showRep /></Card>
    </div>
  );
}
