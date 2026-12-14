import { Suspense } from "react";
import { CallList } from "@/components/call-list";
import { CalledTodayTile, isCurrentMonth } from "@/components/called-today";
import { MonthPicker } from "@/components/month-picker";
import { parsePage } from "@/components/pager";
import { RepFilterLoader } from "@/components/rep-filter-loader";
import { StatGrid } from "@/components/stat";
import { CardSkeleton } from "@/components/skeleton";
import { PageTitle } from "@/components/ui";
import { parseDayRange, parsePeriod, ymString } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function CallFeed({ searchParams }: { searchParams: Promise<{ ym?: string; rep?: string; p?: string; from?: string; to?: string }> }) {
  await requirePage("admin.calls");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const range = parseDayRange(sp, year, month);
  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Records"
        title="Call remarks feed"
        period={{ year, month }}
        action={
          <div className="flex gap-2">
            <Suspense fallback={<div className="h-9 w-48 animate-pulse rounded-md bg-slate-200" />}>
              <RepFilterLoader value={sp.rep ?? ""} />
            </Suspense>
            <MonthPicker value={ymString(year, month)} />
          </div>
        }
      />
      {(range.filtered || isCurrentMonth(year, month)) && (
        <StatGrid>
          <Suspense fallback={<div className="h-36 animate-pulse rounded-xl bg-slate-200" />}>
            <CalledTodayTile userId={sp.rep ? Number(sp.rep) : undefined} showReps={!sp.rep} range={range} />
          </Suspense>
        </StatGrid>
      )}
      <Suspense key={`${sp.ym}-${sp.rep}-${sp.p}-${range.from}-${range.to}`} fallback={<CardSkeleton rows={10} />}>
        <CallList year={year} month={month} page={parsePage(sp.p)} userId={sp.rep ? Number(sp.rep) : undefined} showRep path="/admin/calls" query={sp} range={range} />
      </Suspense>
    </div>
  );
}
