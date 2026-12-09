import { Suspense } from "react";
import Link from "next/link";
import { CallList } from "@/components/call-list";
import { parsePage } from "@/components/pager";
import { loadRep, RepTitle, RepTrackerSummary } from "@/components/rep-dashboard";
import { CardSkeleton } from "@/components/skeleton";
import { ActivityTable } from "@/components/tracker";
import { Button } from "@/components/ui";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function EffectiveCalls({ searchParams }: { searchParams: Promise<{ ym?: string; logged?: string; p?: string }> }) {
  const user = await requirePage("me.calls");
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  const { m } = await loadRep(user.id, year, month);
  return (
    <div className="space-y-6">
      <RepTitle title="Effective Calls" year={year} month={month} action={<Link href="/calls/new"><Button>+ Log a call</Button></Link>} />
      {sp.logged && <p className="rounded-md bg-green-50 px-4 py-2 text-sm text-green-800">Call saved.</p>}
      <RepTrackerSummary label="Effective Calls" icon="calls" actual={m.calls.total} target={m.target.calls} year={year} month={month} />
      <ActivityTable m={m} rows={["calls"]} title="Effective calls by week" description="Distinct customers called each week; the month counts a customer once." />
      <Suspense key={`${sp.ym}-${sp.p}`} fallback={<CardSkeleton rows={10} />}>
        <CallList year={year} month={month} page={parsePage(sp.p)} userId={user.id} path="/calls" query={{ ym: sp.ym }} />
      </Suspense>
    </div>
  );
}
