import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { DATA_TAG } from "@/lib/cache";
import { getCurrentUser } from "@/lib/rbac";
import { autoSyncDue } from "@/lib/auto-sync";
import { syncWindow } from "@/lib/period";
import { incrementalSince, lastSuccessfulSync, syncZohoInvoices } from "@/lib/sync";
import { zohoConfigured } from "@/lib/zoho";

// Vercel Hobby caps function duration. Large back-fills should use `npm run sync` locally.
export const maxDuration = 60;

const body = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  auto: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user?.access.has("zoho.sync")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!zohoConfigured()) {
    return NextResponse.json({ error: "Zoho Books credentials are not configured (.env.local)." }, { status: 400 });
  }

  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid date range" }, { status: 400 });

  const range = syncWindow(); // last month + this month unless a range is given (CLI-style callers)
  const start = parsed.data.start ?? range.start;
  const end = parsed.data.end ?? range.end;

  if (parsed.data.auto) {
    const last = await lastSuccessfulSync();
    if (!autoSyncDue(last ? last.syncedAt : null)) {
      return NextResponse.json({ skipped: true, reason: "not due", lastSyncedAt: last?.syncedAt ?? null });
    }
  }

  // Streamed as one JSON object per line, so the page can show a progress bar:
  // {"type":"progress","pct":40,"label":"…"} … then {"type":"done",…result} or {"type":"error","error":"…"}.
  const since = parsed.data.start || parsed.data.end ? null : await incrementalSince(); // explicit range: list everything
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: object) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        const result = await syncZohoInvoices({
          start, end, triggeredBy: user.id, mode: parsed.data.auto ? "auto" : "manual", since,
          onProgress: (pct, label) => send({ type: "progress", pct, label }),
        });
        revalidateTag(DATA_TAG, { expire: 0 }); // new invoices: the next page load reads fresh numbers
        send({ type: "done", ok: true, incremental: !!since, ...result });
      } catch (e) {
        send({ type: "error", error: e instanceof Error ? e.message : "Sync failed" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
