import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { PAGE_SIZE } from "@/components/pager";
import { TIMEZONE } from "./config";
import { monthRange } from "./period";
import { cached } from "./cache";

/** One page (50) of a month's calls plus the total count, in a single request. */
export const callsPage = cached("calls-page-v1", async (year: number, month: number, page: number, opts: { userId?: number } = {}) => {
  const { start, end } = monthRange(year, month);
  const parts: SQL[] = [sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date BETWEEN ${start} AND ${end}`];
  if (opts.userId) parts.push(eq(s.callLogs.userId, opts.userId));
  const where = and(...parts);
  const d = db();
  const [[count], rows] = await d.batch([
    d.select({ n: sql<number>`count(*)::int` }).from(s.callLogs).where(where),
    d.select({
        id: s.callLogs.id, loggedAt: s.callLogs.loggedAt, weekBucket: s.callLogs.weekBucket, hospitalName: s.callLogs.hospitalName,
        outcome: s.callLogs.outcome, remarks: s.callLogs.remarks, rep: s.users.shortName,
      })
      .from(s.callLogs)
      .leftJoin(s.users, eq(s.callLogs.userId, s.users.id))
      .where(where)
      .orderBy(desc(s.callLogs.loggedAt), desc(s.callLogs.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
  ]);
  return { total: count.n, rows };
});
