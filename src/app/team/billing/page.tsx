import { TeamTitle, TeamWeeklyTable, loadTeam } from "@/components/team";

export default async function TeamBilling({ searchParams }: { searchParams: Promise<{ ym?: string }> }) {
  const { year, month, rows, total } = await loadTeam(searchParams);
  return (
    <div className="space-y-6">
      <TeamTitle title="Billing Efficiency" year={year} month={month} />
      <TeamWeeklyTable
        title="Unique billed customers" description="Weekly counts; a rep's month total counts each customer once."
        rows={rows} total={total} pick={(m) => m.billing} target={(m) => m.target.billing}
        footnote="Grand Total adds up each rep's customers, so a hospital billed by two reps counts twice."
      />
    </div>
  );
}
