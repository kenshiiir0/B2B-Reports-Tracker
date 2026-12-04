export const peso = (n: number) =>
  "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

export const num = (n: number) => n.toLocaleString("en-PH", { maximumFractionDigits: 0 });

export const pct = (actual: number, target: number) =>
  target > 0 ? `${Math.round((actual / target) * 100)}%` : "—";

export const dateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-PH", {
    timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
