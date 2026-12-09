import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { DATA_TAG } from "@/lib/cache";
import { syncWindow } from "@/lib/period";
import { incrementalSince, lastSuccessfulSync, syncZohoInvoices } from "@/lib/sync";
import { zohoConfigured } from "@/lib/zoho";

export const maxDuration = 60;

/**
 * Scheduled Zoho sync at 11:55 am and 3:55 pm Manila (vercel.json: 03:55 and 07:55 UTC), 5 minutes before the
 * progress email. Vercel sends "Authorization: Bearer <CRON_SECRET>". Syncs last month + this month, unless
 * someone synced in the last 5 minutes. (On Vercel's Hobby plan a job may run any time within its hour; the
 * email job syncs again itself if this one is more than 10 minutes old.)
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!zohoConfigured()) return NextResponse.json({ error: "Zoho Books is not configured" }, { status: 400 });

  const last = await lastSuccessfulSync();
  if (last && Date.now() - new Date(last.syncedAt).getTime() < 5 * 60_000) {
    return NextResponse.json({ skipped: true, reason: "synced in the last 5 minutes" });
  }
  const { start, end } = syncWindow();
  try {
    const result = await syncZohoInvoices({ start, end, triggeredBy: null, mode: "auto", since: await incrementalSince() });
    revalidateTag(DATA_TAG, { expire: 0 });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sync failed" }, { status: 500 });
  }
}
