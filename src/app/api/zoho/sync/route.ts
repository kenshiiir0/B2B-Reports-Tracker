import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { DATA_TAG } from "@/lib/cache";
import { AUTO_SYNC_AFTER_MINUTES } from "@/lib/config";
import { monthRange, nowInManila } from "@/lib/period";
import { lastSuccessfulSync, syncZohoInvoices } from "@/lib/sync";
import { zohoConfigured } from "@/lib/zoho";

// Vercel Hobby caps function duration. Large back-fills should use `npm run sync` locally.
export const maxDuration = 60;

const body = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  auto: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (session?.user?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!zohoConfigured()) {
    return NextResponse.json({ error: "Zoho Books credentials are not configured (.env.local)." }, { status: 400 });
  }

  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid date range" }, { status: 400 });

  const { year, month } = nowInManila();
  const range = monthRange(year, month);
  const start = parsed.data.start ?? range.start;
  const end = parsed.data.end ?? range.end;

  if (parsed.data.auto) {
    const last = await lastSuccessfulSync();
    if (last && Date.now() - last.syncedAt.getTime() < AUTO_SYNC_AFTER_MINUTES * 60_000) {
      return NextResponse.json({ skipped: true, reason: "recent", lastSyncedAt: last.syncedAt });
    }
  }

  try {
    const result = await syncZohoInvoices({
      start, end, triggeredBy: session.user.userId, mode: parsed.data.auto ? "auto" : "manual",
    });
    revalidateTag(DATA_TAG, { expire: 0 }); // new invoices: the next page load reads fresh numbers
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sync failed" }, { status: 500 });
  }
}
