import { dateTime } from "@/lib/format";
import { UNSUCCESSFUL_OUTCOMES } from "@/lib/config";
import { Badge } from "./ui";

type Row = { id: number; loggedAt: Date | string; weekBucket: string; hospitalName: string; outcome: string; remarks: string | null; rep?: string | null };

export function CallTable({ rows, showRep }: { rows: Row[]; showRep?: boolean }) {
  if (rows.length === 0) return <p className="px-5 py-6 text-sm text-slate-500">No calls logged for this period.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="data">
        <thead>
          <tr><th>When</th><th>Week</th>{showRep && <th>Rep</th>}<th>Hospital</th><th>Outcome</th><th>Remarks</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{dateTime(r.loggedAt)}</td>
              <td>{r.weekBucket}</td>
              {showRep && <td>{r.rep}</td>}
              <td>{r.hospitalName}</td>
              <td>
                <Badge tone={UNSUCCESSFUL_OUTCOMES.includes(r.outcome) ? "slate" : r.outcome === "PO Placed" ? "green" : "teal"}>{r.outcome}</Badge>
              </td>
              <td className="max-w-md !whitespace-normal text-slate-600">{r.remarks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
