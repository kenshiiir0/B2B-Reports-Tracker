import { desc, eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { db, s } from "@/db";
import { cached, DATA_TAG } from "@/lib/cache";

/**
 * The newest finished sync, for open pages to notice new data (components/live-refresh.tsx).
 * Cached under the data tag, so polling doesn't wake the database: a sync from the app clears the tag at
 * once; one from a terminal (npm run sync / backfill) shows within the cache's 5 minutes.
 */
const latestSync = cached("data-version-v1", async () => {
  const [row] = await db().select({ id: s.syncLogs.id, mode: s.syncLogs.mode }).from(s.syncLogs)
    .where(eq(s.syncLogs.status, "success")).orderBy(desc(s.syncLogs.id)).limit(1);
  return row ?? { id: 0, mode: "" };
});

export async function GET(req: Request) {
  const v = await latestSync();
  const known = Number(new URL(req.url).searchParams.get("v") ?? 0);
  // Terminal syncs can't clear the page cache themselves: the first page to notice one does.
  if (known && v.id > known && (v.mode === "cli" || v.mode === "backfill")) revalidateTag(DATA_TAG, { expire: 0 });
  return NextResponse.json({ v: v.id }, { headers: { "Cache-Control": "no-store" } });
}
