/**
 * Zoho auto-sync runs only at fixed times of day (Manila): AUTO_SYNC_HOURS. Between those times,
 * syncing is manual (the "Sync Zoho Books" button). Pure functions, safe in the browser too.
 *
 * A slot is "due" once its time has passed today and no successful sync has happened since then:
 * the scheduled job (vercel.json, /api/cron/zoho-sync) runs it on time, and opening the admin
 * Overview after the slot catches it up if the job didn't run (e.g. on localhost).
 */
export const AUTO_SYNC_HOURS = [12, 16]; // 12:00 nn and 4:00 pm, Asia/Manila

const MANILA_OFFSET_H = 8; // UTC+8 all year, no daylight saving

/** Manila calendar date of an instant. */
function manilaDate(now: Date) {
  const m = new Date(now.getTime() + MANILA_OFFSET_H * 3600_000);
  return { y: m.getUTCFullYear(), mo: m.getUTCMonth(), d: m.getUTCDate() };
}

/** The instant of today's (Manila) slot at `hour`. */
function slotAt(now: Date, hour: number) {
  const { y, mo, d } = manilaDate(now);
  return new Date(Date.UTC(y, mo, d, hour - MANILA_OFFSET_H, 0, 0));
}

/** The latest slot today that has already passed, or null before the first one. */
export function lastAutoSlot(now = new Date()): Date | null {
  const passed = AUTO_SYNC_HOURS.map((h) => slotAt(now, h)).filter((t) => t.getTime() <= now.getTime());
  return passed.length ? passed[passed.length - 1] : null;
}

/** True when a slot has passed today and there has been no successful sync since it. */
export function autoSyncDue(lastSyncedAt: Date | null, now = new Date()) {
  const slot = lastAutoSlot(now);
  return !!slot && (!lastSyncedAt || lastSyncedAt.getTime() < slot.getTime());
}

const label = (h: number) => (h === 12 ? "12:00 nn" : h < 12 ? `${h}:00 am` : `${h - 12}:00 pm`);
export const AUTO_SYNC_LABEL = AUTO_SYNC_HOURS.map(label).join(" and ");
