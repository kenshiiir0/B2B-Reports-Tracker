import { RepOverview } from "@/components/rep-dashboard";
import { parsePeriod } from "@/lib/period";
import { requirePage } from "@/lib/rbac";

export default async function MyOverview({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const user = await requirePage("me.overview");
  const { year, month } = parsePeriod((await searchParams).ym);
  // userId always comes from the session, so a rep can only ever see their own numbers
  return <RepOverview userId={user.id} year={year} month={month} />;
}
