export const peso = (n: number) =>
  "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

export const num = (n: number) => n.toLocaleString("en-PH", { maximumFractionDigits: 0 });

/** A ratio (0–1) as a percentage with 2 decimals, e.g. 0.1166 → "11.66%". */
export const percent = (ratio: number) => `${(ratio * 100).toFixed(2)}%`;

/** actual ÷ target as a percentage with 2 decimals; "—" without a target. */
export const pct = (actual: number, target: number) => (target > 0 ? percent(actual / target) : "—");

export const dateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-PH", {
    timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
