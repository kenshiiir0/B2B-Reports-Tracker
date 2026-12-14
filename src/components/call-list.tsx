import { callsPage } from "@/lib/calls";
import { CallTable } from "./call-table";
import { DateRangeFilter } from "./date-range-filter";
import { Pager } from "./pager";
import { Card, CardHeader } from "./ui";

export async function CallList({ year, month, page, userId, showRep, path, query, range }: {
  year: number; month: number; page: number; userId?: number; showRep?: boolean;
  path: string; query: Record<string, string | undefined>;
  /** the date filter, from parseDayRange */
  range: { from: string; to: string; filtered: boolean; start: string; end: string };
}) {
  const { total, rows } = await callsPage(year, month, page, { userId, from: range.from, to: range.to });
  return (
    <Card>
      <CardHeader title={`${total} call(s) logged`} action={<DateRangeFilter {...range} />} />
      <CallTable rows={rows} showRep={showRep} />
      <Pager page={page} total={total} path={path} query={query} />
    </Card>
  );
}
