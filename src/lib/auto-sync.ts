/**
 * Zoho auto-sync runs only at fixed times of day (Manila): AUTO_SYNC_TIMES, 5 minutes before the progress
 * email (PROGRESS_EMAIL_TIMES, lib/progress-email.ts) so the email has fresh numbers. Between those times,
 * syncing is manual (the "Sync Zoho Books" button). Pure functions, safe in the browser too.
 *
 * A slot is "due" once its time has passed today and no successful sync has happened since then:
 * the scheduled job (vercel.json, /api/cron/zoho-sync) runs it, and opening the admin
 * Overview after the slot catches it up if the job didn't run (e.g. on localhost).
 */
export type ClockTime = { h: number; m: number };

export const AUTO_SYNC_TIMES: ClockTime[] = [{ h: 11, m: 55 }, { h: 15, m: 55 }]; // Asia/Manila
export const PROGRESS_EMAIL_TIMES: ClockTime[] = [{ h: 12, m: 0 }, { h: 16, m: 0 }]; // Asia/Manila

const MANILA_OFFSET_H = 8; // UTC+8 all year, no daylight saving

/** Manila calendar date of an instant. */
function manilaDate(now: Date) {
  const m = new Date(now.getTime() + MANILA_OFFSET_H * 3600_000);
  return { y: m.getUTCFullYear(), mo: m.getUTCMonth(), d: m.getUTCDate() };
}

/** The instant of today's (Manila) slot at `t`. */
function slotAt(now: Date, t: ClockTime) {
  const { y, mo, d } = manilaDate(now);
  return new Date(Date.UTC(y, mo, d, t.h - MANILA_OFFSET_H, t.m, 0));
}

/** The latest of `times` today that has already passed, or null before the first one. */
export function lastSlot(times: ClockTime[], now = new Date()): Date | null {
  const passed = times.map((t) => slotAt(now, t)).filter((t) => t.getTime() <= now.getTime());
  return passed.length ? passed[passed.length - 1] : null;
}

/** The latest sync slot today that has already passed, or null before the first one. */
export const lastAutoSlot = (now = new Date()) => lastSlot(AUTO_SYNC_TIMES, now);

/** True when a slot has passed today and there has been no successful sync since it. */
export function autoSyncDue(lastSyncedAt: Date | null, now = new Date()) {
  const slot = lastAutoSlot(now);
  return !!slot && (!lastSyncedAt || lastSyncedAt.getTime() < slot.getTime());
}

export const clockLabel = ({ h, m }: ClockTime) => {
  const mm = String(m).padStart(2, "0");
  return h === 12 && m === 0 ? "12:00 nn" : h < 12 ? `${h}:${mm} am` : `${h === 12 ? 12 : h - 12}:${mm} pm`;
};
export const AUTO_SYNC_LABEL = AUTO_SYNC_TIMES.map(clockLabel).join(" and ");
export const PROGRESS_EMAIL_LABEL = PROGRESS_EMAIL_TIMES.map(clockLabel).join(" and ");
