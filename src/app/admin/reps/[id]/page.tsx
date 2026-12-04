import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { RepDashboard } from "@/components/rep-dashboard";
import { db, s } from "@/db";
import { parsePeriod } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function AdminRepView({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ym?: string }>;
}) {
  await requireRole("admin");
  const id = Number((await params).id);
  const [rep] = await db().select().from(s.users).where(eq(s.users.id, id)).limit(1);
  if (!rep || rep.role !== "rep") notFound();
  const { year, month } = parsePeriod((await searchParams).ym);
  return <RepDashboard userId={rep.id} name={rep.shortName} year={year} month={month} isOwner={false} />;
}
