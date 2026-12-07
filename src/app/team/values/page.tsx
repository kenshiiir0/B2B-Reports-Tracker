import { TeamTitle, loadTeam } from "@/components/team";
import { RevenueTst } from "@/components/tst";

export default async function TeamValues({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams);
  return (
    <div className="space-y-6">
      <TeamTitle title="Revenue" year={year} month={month} />
      <RevenueTst rows={rows} total={total} />
    </div>
  );
}
