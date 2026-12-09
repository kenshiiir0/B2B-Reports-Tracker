import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { DATA_TAG } from "@/lib/cache";
import { getCurrentUser } from "@/lib/rbac";
import { runningBackfill } from "@/lib/sync";

/** Progress of a history back-fill (scripts/backfill.ts) for the bottom-right panel; null when none is active. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.access.has("zoho.sync")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const b = await runningBackfill();
  // Finished: drop cached pages so the loaded months show up.
  if (b && b.status !== "running") revalidateTag(DATA_TAG, { expire: 0 });
  return NextResponse.json(
    { backfill: b && { id: b.id, pct: b.pct ?? 0, label: b.label ?? "", status: b.status } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
