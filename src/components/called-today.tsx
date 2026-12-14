import { calledBetween } from "@/lib/calls";
import { num } from "@/lib/format";
import { nowInManila, todayIso } from "@/lib/period";
import { StatTile } from "./stat";

/** True when the page shows the current Manila month. */
export function isCurrentMonth(year: number, month: number) {
  const now = nowInManila();
  return now.year === year && now.month === month;
}

const short = (iso: string, weekday = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-PH", { ...(weekday && { weekday: "short" }), month: "short", day: "numeric" });

/**
 * KPI tile: how many people (distinct customers) were called, Manila time.
 * Without a range it is today; with the call list's date filter it follows those dates.
 * `userId` limits it to one rep; `showReps` lists each rep's count under the number.
 */
export async function CalledTodayTile({ userId, showReps, range }: {
  userId?: number; showReps?: boolean; range?: { from: string; to: string; filtered: boolean };
}) {
  const today = todayIso();
  const [from, to] = range?.filtered ? [range.from, range.to] : [today, today];
  const { people, calls, byRep } = await calledBetween(from, to, userId);
  const isToday = from === today && to === today;
  const label = isToday ? "People called today" : from === to ? `People called on ${short(from)}` : "People called";
  const when = from === to ? short(from, true) : `${short(from)} – ${short(to)}`;
  return (
    <StatTile
      label={label} icon="calls" value={num(people)}
      sub={
        <span className="space-y-1">
          <span className="block">{when} · {num(calls)} call{calls === 1 ? "" : "s"} logged</span>
          {showReps && (byRep.length
            ? <span className="block">{byRep.map((r) => `${r.name} ${num(r.people)}`).join(" · ")}</span>
            : <span className="block">No calls {isToday ? "yet today" : "on these dates"}</span>)}
        </span>
      }
    />
  );
}
