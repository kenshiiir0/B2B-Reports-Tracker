import { Suspense } from "react";
import Link from "next/link";
import { CallList } from "@/components/call-list";
import { CallsFilter } from "@/components/calls-filter";
import { parsePage } from "@/components/pager";
import { loadRep, RepTitle, RepTrackerSummary } from "@/components/rep-dashboard";
import { CardSkeleton } from "@/components/skeleton";
import { ActivityTable } from "@/components/tracker";
import { Button } from "@/components/ui";
import { callsDescription } from "@/lib/metrics";
import { parsePeriod } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function EffectiveCalls({ searchParams }: { searchParams: Promise<{ ym?: string; logged?: string; p?: string; calls?: string }> }) {
  const user = await requireRole("rep");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const allCalls = sp.calls === "all";
  const { m } = await loadRep(user.id, year, month, { allCalls });
  return (
    <div className="space-y-6">
      <RepTitle title="Effective Calls" year={year} month={month} filter={<CallsFilter all={allCalls} />} action={<Link href="/calls/new"><Button>+ Add call</Button></Link>} />
      {sp.logged && <p className="rounded-md bg-green-50 px-4 py-2 text-sm text-green-800">Call saved.</p>}
      <RepTrackerSummary label={allCalls ? "All dial attempts" : "Effective Calls"} icon="calls" actual={m.calls.total} target={m.target.calls} year={year} month={month} />
      <ActivityTable m={m} rows={["calls"]} title={allCalls ? "All dial attempts by week" : "Effective calls by week"} description={`Distinct customers called each week; the month counts a customer once. ${callsDescription(allCalls)}`} />
      <Suspense key={`${sp.ym}-${sp.p}`} fallback={<CardSkeleton rows={10} />}>
        <CallList year={year} month={month} page={parsePage(sp.p)} userId={user.id} path="/calls" query={{ ym: sp.ym, calls: sp.calls }} />
      </Suspense>
    </div>
  );
}
