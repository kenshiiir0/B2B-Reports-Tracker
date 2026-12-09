import { getCurrentUser } from "@/lib/rbac";
import { parsePeriod } from "@/lib/period";
import { buildTstWorkbook } from "@/lib/tst-export";

/** GET /api/export/tst?ym=2026-12 -> the Overview as "<MON>_TST" xlsx (needs the "export.tst" access point). */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user?.access.has("export.tst")) return Response.json({ error: "Forbidden" }, { status: 403 });
  const { year, month } = parsePeriod(new URL(req.url).searchParams.get("ym") ?? undefined);
  const { buffer, filename } = await buildTstWorkbook(year, month);
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
