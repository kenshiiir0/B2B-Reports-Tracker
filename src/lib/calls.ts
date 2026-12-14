import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { PAGE_SIZE } from "@/components/pager";
import { TIMEZONE } from "./config";
import { monthRange } from "./period";
import { cached } from "./cache";

/** One page (50) of a month's calls plus the total count, in a single request. `from`/`to` narrow it to some days. */
export const callsPage = cached("calls-page-v2", async (year: number, month: number, page: number, opts: { userId?: number; from?: string; to?: string } = {}) => {
  const range = monthRange(year, month);
  const start = opts.from ?? range.start;
  const end = opts.to ?? range.end;
  const parts: SQL[] = [sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date BETWEEN ${start} AND ${end}`];
  if (opts.userId) parts.push(eq(s.callLogs.userId, opts.userId));
  const where = and(...parts);
  const d = db();
  const [[count], rows] = await d.batch([
    d.select({ n: sql<number>`count(*)::int` }).from(s.callLogs).where(where),
    d.select({
        id: s.callLogs.id, loggedAt: s.callLogs.loggedAt, weekBucket: s.callLogs.weekBucket, hospitalName: s.callLogs.hospitalName,
        remarks: s.callLogs.remarks, rep: s.users.shortName,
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

/**
 * Calls between two Manila days, both included ("YYYY-MM-DD"; today is passed in so the cache rolls over at midnight).
 * people = distinct customers called (same key as Effective Calls), calls = every call logged;
 * byRep = the same two counts per rep who called in that range, most people first.
 */
export const calledBetween = cached("called-between-v1", async (from: string, to: string, userId?: number) => {
  const callKey = sql`coalesce(${s.callLogs.customerId}, lower(trim(${s.callLogs.hospitalName})))`;
  const parts: SQL[] = [sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date BETWEEN ${from} AND ${to}`];
  if (userId) parts.push(eq(s.callLogs.userId, userId));
  const where = and(...parts);
  const d = db();
  const [[all], byRep] = await d.batch([
    d.select({ people: sql<number>`count(distinct ${callKey})::int`, calls: sql<number>`count(*)::int` }).from(s.callLogs).where(where),
    d.select({ name: s.users.shortName, people: sql<number>`count(distinct ${callKey})::int`, calls: sql<number>`count(*)::int` })
      .from(s.callLogs)
      .innerJoin(s.users, eq(s.callLogs.userId, s.users.id))
      .where(where)
      .groupBy(s.users.shortName)
      .orderBy(desc(sql`count(distinct ${callKey})`)),
  ]);
  return { people: all.people, calls: all.calls, byRep };
});
