import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { autoSyncDue } from "@/lib/auto-sync";
import { DATA_TAG } from "@/lib/cache";
import { monthRange, nowInManila } from "@/lib/period";
import { lastSuccessfulSync, syncZohoInvoices } from "@/lib/sync";
import { zohoConfigured } from "@/lib/zoho";

export const maxDuration = 60;

/**
 * Scheduled Zoho sync at 12:00 nn and 4:00 pm Manila (vercel.json: 04:00 and 08:00 UTC).
 * Vercel sends "Authorization: Bearer <CRON_SECRET>". Syncs the current month, unless someone
 * already synced since the slot.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!zohoConfigured()) return NextResponse.json({ error: "Zoho Books is not configured" }, { status: 400 });

  const last = await lastSuccessfulSync();
  if (!autoSyncDue(last ? last.syncedAt : null)) {
    return NextResponse.json({ skipped: true, reason: "already synced since the slot" });
  }
  const { year, month } = nowInManila();
  const { start, end } = monthRange(year, month);
  try {
    const result = await syncZohoInvoices({ start, end, triggeredBy: null, mode: "auto" });
    revalidateTag(DATA_TAG, { expire: 0 });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sync failed" }, { status: 500 });
  }
}
