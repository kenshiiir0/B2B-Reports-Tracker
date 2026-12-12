import { dateTime } from "@/lib/format";
import { ReportScroll } from "./ui";

type Row = { id: number; loggedAt: Date | string; weekBucket: string; hospitalName: string; remarks: string | null; rep?: string | null };

export function CallTable({ rows, showRep }: { rows: Row[]; showRep?: boolean }) {
  if (rows.length === 0) return <p className="px-5 py-6 text-sm text-slate-500">No calls logged for this period.</p>;
  return (
    <ReportScroll label="Call history">
      <table className="data">
        <thead>
          <tr><th>When</th><th>Week</th>{showRep && <th>Rep</th>}<th>Hospital</th><th>Remarks</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{dateTime(r.loggedAt)}</td>
              <td>{r.weekBucket}</td>
              {showRep && <td>{r.rep}</td>}
              <td>{r.hospitalName}</td>
              <td className="min-w-48 max-w-md !whitespace-normal break-words text-slate-600">{r.remarks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ReportScroll>
  );
}
