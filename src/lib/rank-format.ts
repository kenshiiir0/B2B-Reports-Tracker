/** Shared by the Company ranking card (server) and its per-day table (client). */
export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" });

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00+08:00`).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", ...o });
/** "Dec 1" */
export const dateOnly = (iso: string) => fmt(iso, { month: "short", day: "numeric" });
/** "Tuesday" */
export const weekdayName = (iso: string) => fmt(iso, { weekday: "long" });
