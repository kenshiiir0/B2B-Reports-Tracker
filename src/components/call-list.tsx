import { callsPage } from "@/lib/calls";
import { CallTable } from "./call-table";
import { Pager } from "./pager";
import { Card, CardHeader } from "./ui";

export async function CallList({ year, month, page, userId, showRep, path, query }: {
  year: number; month: number; page: number; userId?: number; showRep?: boolean;
  path: string; query: Record<string, string | undefined>;
}) {
  const { total, rows } = await callsPage(year, month, page, { userId });
  return (
    <Card>
      <CardHeader title={`${total} call(s) logged`} />
      <CallTable rows={rows} showRep={showRep} />
      <Pager page={page} total={total} path={path} query={query} />
    </Card>
  );
}
