import { RepDashboard } from "@/components/rep-dashboard";
import { parsePeriod } from "@/lib/period";
import { requireRole } from "@/lib/rbac";

export default async function MyDashboard({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requireRole("rep");
  const { year, month } = parsePeriod((await searchParams).ym);
  // userId always comes from the session, so a rep can only ever see their own numbers
  return <RepDashboard userId={user.id} name={user.shortName} year={year} month={month} isOwner />;
}
