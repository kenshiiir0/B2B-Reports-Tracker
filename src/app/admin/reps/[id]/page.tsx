import { notFound } from "next/navigation";
import { parsePage } from "@/components/pager";
import { RepFullView } from "@/components/rep-dashboard";
import { parsePeriod } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function AdminRepView({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ym?: string; p?: string }>;
}) {
  await requireRole("admin");
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  return <RepFullView userId={id} year={year} month={month} page={parsePage(sp.p)} path={`/admin/reps/${id}`} query={sp} />;
}
