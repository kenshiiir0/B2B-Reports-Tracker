import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, s } from "@/db";
import { TIMEZONE } from "./config";
import { monthRange } from "./period";

export async function callsForMonth(year: number, month: number, opts: { userId?: number; outcome?: string } = {}) {
  const { start, end } = monthRange(year, month);
  const where: SQL[] = [sql`(${s.callLogs.loggedAt} AT TIME ZONE ${TIMEZONE})::date BETWEEN ${start} AND ${end}`];
  if (opts.userId) where.push(eq(s.callLogs.userId, opts.userId));
  if (opts.outcome) where.push(eq(s.callLogs.outcome, opts.outcome));
  return db()
    .select({
      id: s.callLogs.id, loggedAt: s.callLogs.loggedAt, weekBucket: s.callLogs.weekBucket, hospitalName: s.callLogs.hospitalName,
      outcome: s.callLogs.outcome, remarks: s.callLogs.remarks, rep: s.users.shortName,
    })
    .from(s.callLogs)
    .leftJoin(s.users, eq(s.callLogs.userId, s.users.id))
    .where(and(...where))
    .orderBy(desc(s.callLogs.loggedAt))
    .limit(1000);
}
