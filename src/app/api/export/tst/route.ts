import { auth } from "@/auth";
import { parsePeriod } from "@/lib/period";
import { buildTstWorkbook } from "@/lib/tst-export";

/** GET /api/export/tst?ym=2026-12 -> the Overview as "<MON>_TST" xlsx (admins only). */
export async function GET(req: Request) {
  const session = await auth();
  if (session?.user?.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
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
