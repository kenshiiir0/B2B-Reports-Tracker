import { calledOnDay } from "@/lib/calls";
import { num } from "@/lib/format";
import { nowInManila, todayIso } from "@/lib/period";
import { StatTile } from "./stat";

/** True when the page shows the current Manila month (the "today" card only makes sense then). */
export function isCurrentMonth(year: number, month: number) {
  const now = nowInManila();
  return now.year === year && now.month === month;
}

/**
 * KPI tile: how many people (distinct customers) were called today, Manila time.
 * `userId` limits it to one rep; `showReps` lists each rep's count under the number.
 */
export async function CalledTodayTile({ userId, showReps }: { userId?: number; showReps?: boolean }) {
  const today = todayIso();
  const { people, calls, byRep } = await calledOnDay(today, userId);
  const date = new Date(`${today}T00:00:00`).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" });
  return (
    <StatTile
      label="People called today" icon="calls" value={num(people)}
      sub={
        <span className="space-y-1">
          <span className="block">{date} · {num(calls)} call{calls === 1 ? "" : "s"} logged</span>
          {showReps && (byRep.length
            ? <span className="block">{byRep.map((r) => `${r.name} ${num(r.people)}`).join(" · ")}</span>
            : <span className="block">No calls yet today</span>)}
        </span>
      }
    />
  );
}
