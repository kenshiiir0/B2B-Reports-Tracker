import { notFound } from "next/navigation";
import { parsePage } from "@/components/pager";
import { RepFullView } from "@/components/rep-dashboard";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function AdminRepView({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ym?: string; p?: string }>;
}) {
  await requirePage("admin.overview", "admin.team", "team.values", "team.tlb", "team.billing", "team.calls");
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const { year, month } = parsePeriod(sp.ym);
  return <RepFullView userId={id} year={year} month={month} page={parsePage(sp.p)} path={`/admin/reps/${id}`} query={sp} />;
}
