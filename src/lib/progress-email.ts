import { revalidateTag } from "next/cache";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { db, s } from "@/db";
import { clockLabel, lastSlot, PROGRESS_EMAIL_LABEL, PROGRESS_EMAIL_TIMES } from "./auto-sync";
import { DATA_TAG } from "./cache";
import { dateTime, num, peso } from "./format";
import { mailConfigured, mailFrom, sendMail } from "./mailer";
import { getMonthlyMetrics, grandTotal, type RepMetrics } from "./metrics";
import { monthPace, nowInManila, periodLabel, todayIso, workingDaysLeft, syncWindow } from "./period";
import { getSetting, setSetting } from "./settings";
import { incrementalSince, lastSuccessfulSync, syncZohoInvoices } from "./sync";
import { zohoConfigured } from "./zoho";

/**
 * The progress email: each rep's month so far, To the main recipient(s) with the other admins on CC, at
 * 12:00 nn and 4:00 pm Manila (vercel.json → /api/cron/progress-email). The Zoho sync runs 5 minutes before;
 * if it didn't (or failed), the email syncs first itself. Every email is kept in email_logs.
 */

export const EMAIL_SETTINGS_KEY = "progress_email";
export type EmailSettings = { enabled: boolean; toUserIds: number[]; ccUserIds: number[] };
const DEFAULT_SETTINGS: EmailSettings = { enabled: false, toUserIds: [], ccUserIds: [] };

export async function getEmailSettings(): Promise<EmailSettings> {
  return { ...DEFAULT_SETTINGS, ...(await getSetting<Partial<EmailSettings>>(EMAIL_SETTINGS_KEY, {})) };
}
export const saveEmailSettings = (v: EmailSettings) => setSetting(EMAIL_SETTINGS_KEY, v);

/** Email addresses (work email, else sign-in email) of the chosen accounts that are still active (To wins over CC). */
export async function recipients(settings: EmailSettings) {
  const ids = [...settings.toUserIds, ...settings.ccUserIds];
  const rows = ids.length
    ? await db().select({ id: s.users.id, email: s.users.email, workEmail: s.users.workEmail }).from(s.users).where(and(inArray(s.users.id, ids), eq(s.users.isActive, true)))
    : [];
  const byId = new Map(rows.map((r) => [r.id, r.workEmail || r.email]));
  const to = settings.toUserIds.map((id) => byId.get(id)).filter((e): e is string => !!e);
  const cc = settings.ccUserIds.filter((id) => !settings.toUserIds.includes(id)).map((id) => byId.get(id)).filter((e): e is string => !!e);
  return { to, cc };
}

/** Manila "YYYY-MM-DD HH:MM" of an instant. */
const manilaStamp = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

/** The email slot due now ("2026-12-09 12:00"), or null before 12:00 nn. */
export function currentEmailSlot(now = new Date()) {
  const slot = lastSlot(PROGRESS_EMAIL_TIMES, now);
  return slot ? manilaStamp(slot) : null;
}

/** The next scheduled slot after `now` ("2026-12-09 16:00"): later today, else tomorrow's first. For the preview. */
export function nextEmailSlot(now = new Date()) {
  const m = new Date(now.getTime() + 8 * 3600_000);
  const mins = m.getUTCHours() * 60 + m.getUTCMinutes();
  const pad = (n: number) => String(n).padStart(2, "0");
  const later = PROGRESS_EMAIL_TIMES.find((t) => t.h * 60 + t.m > mins);
  const t = later ?? PROGRESS_EMAIL_TIMES[0];
  const day = later ? m : new Date(m.getTime() + 24 * 3600_000);
  return { slot: `${day.toISOString().slice(0, 10)} ${pad(t.h)}:${pad(t.m)}`, today: !!later, label: clockLabel(t) };
}

const slotLabel = (slot: string) => {
  const [h, m] = slot.slice(11).split(":").map(Number);
  return clockLabel({ h, m });
};

// ---------- the numbers ----------

/** Net sales (line Item Total) per rep for one day. */
async function salesOn(day: string) {
  const rows = await db()
    .select({ userId: s.invoices.userId, sales: sql<number>`coalesce(sum(${s.invoiceItems.itemTotal}), 0)::float` })
    .from(s.invoiceItems)
    .innerJoin(s.invoices, eq(s.invoiceItems.invoiceId, s.invoices.invoiceId))
    .where(eq(s.invoices.invoiceDate, day))
    .groupBy(s.invoices.userId);
  return new Map(rows.filter((r) => r.userId != null).map((r) => [r.userId!, Number(r.sales)]));
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

/** Green at or above pace, amber within 80% of pace, red below. */
function tone(actual: number, target: number, pace: number) {
  if (target <= 0) return { fg: "#64748b", bg: "#f1f5f9" };
  const r = actual / target;
  if (r >= pace) return { fg: "#047857", bg: "#d1fae5" };
  if (r >= pace * 0.8) return { fg: "#b45309", bg: "#fef3c7" };
  return { fg: "#b91c1c", bg: "#fee2e2" };
}

const pctText = (a: number, t: number) => (t > 0 ? `${Math.round((a / t) * 100)}%` : "no target");

function onPaceCount(m: RepMetrics, pace: number) {
  const pairs: [number, number][] = [[m.values.total, m.target.values], [m.tlb.total, m.target.tlb], [m.billing.total, m.target.billing], [m.calls.total, m.target.calls]];
  const withTarget = pairs.filter(([, t]) => t > 0);
  return { on: withTarget.filter(([a, t]) => a / t >= pace).length, of: withTarget.length };
}

export async function buildProgressEmail(opts: { slot?: string | null; syncedAt: Date | null; syncError?: string | null; note?: string }) {
  const { year, month } = nowInManila();
  const today = todayIso();
  const [{ reps, metrics }, todaySales] = await Promise.all([getMonthlyMetrics(year, month, undefined, true), salesOn(today)]);
  const pace = monthPace(year, month);
  const daysLeft = workingDaysLeft(year, month);
  const rows = reps.map((r) => ({ name: r.shortName, m: metrics.get(r.id)!, today: todaySales.get(r.id) ?? 0 }))
    .sort((a, b) => (b.m.target.values ? b.m.values.total / b.m.target.values : -1) - (a.m.target.values ? a.m.values.total / a.m.target.values : -1));
  const total = grandTotal(rows.map((r) => r.m));
  const totalToday = rows.reduce((n, r) => n + r.today, 0);

  const when = opts.slot ? slotLabel(opts.slot) : new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }).format(new Date());
  const dayLabel = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date());
  const subject = `B2B sales progress · ${dayLabel} · ${when}`;

  const th = (t: string, align = "right") => `<th style="padding:8px 7px;text-align:${align};font-size:11px;line-height:1.3;letter-spacing:.03em;text-transform:uppercase;color:#475569;border-bottom:2px solid #cbd5e1;vertical-align:bottom">${t}</th>`;
  const td = (t: string, align = "right", extra = "") => `<td style="padding:8px 7px;text-align:${align};border-bottom:1px solid #e2e8f0;white-space:nowrap;${extra}">${t}</td>`;
  const chip = (a: number, t: number) => {
    const c = tone(a, t, pace);
    return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${c.bg};color:${c.fg};font-weight:600">${pctText(a, t)}</span>`;
  };
  const count = (a: number, t: number) => `<span style="color:${tone(a, t, pace).fg};font-weight:600">${num(a)}</span>${t > 0 ? ` <span style="color:#94a3b8">/ ${num(t)}</span>` : ""}`;
  const perDay = (m: RepMetrics) => {
    const left = Math.max(0, m.target.values - m.values.total);
    if (m.target.values <= 0) return "—";
    if (left === 0) return `<span style="color:#047857;font-weight:600">target met</span>`;
    return daysLeft > 0 ? peso(left / daysLeft) : peso(left);
  };
  const rowHtml = (name: string, m: RepMetrics, todayAmt: number, bold = false) => {
    const p = onPaceCount(m, pace);
    const st = bold ? "font-weight:700;background:#f8fafc;" : "";
    return `<tr>${td(esc(name), "left", st + "font-weight:600")}${td(peso(todayAmt), "right", st)}${td(peso(m.values.total), "right", st)}${td(peso(m.target.values), "right", st + "color:#64748b")}${td(chip(m.values.total, m.target.values), "right", st)}${td(perDay(m), "right", st)}${td(count(m.tlb.total, m.target.tlb), "right", st)}${td(count(m.billing.total, m.target.billing), "right", st)}${td(count(m.calls.total, m.target.calls), "right", st)}${td(p.of ? `${p.on} of ${p.of}` : "—", "center", st)}</tr>`;
  };

  const url = appUrl();
  const syncLine = opts.syncError
    ? `<span style="color:#b91c1c">The Zoho Books sync failed (${esc(opts.syncError)}), so these numbers are from the last sync${opts.syncedAt ? ` at ${esc(dateTime(opts.syncedAt))}` : ""}.</span>`
    : opts.syncedAt ? `Invoices from Zoho Books as of ${esc(dateTime(opts.syncedAt))}.` : "Invoices from Zoho Books.";

  const html = `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a;font-size:14px">
<div style="max-width:1040px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#0f766e;color:#ffffff;padding:20px 24px">
<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85">B2B Sales Tracker · ${esc(when)} update</div>
<div style="font-size:22px;font-weight:700;margin-top:4px">${esc(periodLabel(year, month))}: progress as of ${esc(dayLabel)}</div>
</div>
<div style="padding:20px 24px">
${opts.note ? `<p style="margin:0 0 12px;padding:10px 12px;background:#fef3c7;border-radius:8px;color:#92400e">${esc(opts.note)}</p>` : ""}
<table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px 16px"><tr>
${[
    ["Team revenue", peso(total.values.total), `${pctText(total.values.total, total.target.values)} of ${peso(total.target.values)}`],
    ["Sold today", peso(totalToday), "so far, all reps"],
    ["Month done", `${Math.round(pace * 100)}%`, "of working days (Mon–Sat)"],
    ["Working days left", String(daysLeft), "including today"],
  ].map(([k, v, sub]) => `<td style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;width:25%"><div style="font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748b">${k}</div><div style="font-size:20px;font-weight:700;margin-top:2px">${v}</div><div style="font-size:12px;color:#64748b">${sub}</div></td>`).join("")}
</tr></table>
<p style="margin:0 0 10px;color:#475569">A rep on pace has about <b>${Math.round(pace * 100)}%</b> of each target by today. Green = on pace, amber = a little behind, red = behind.</p>
<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
<thead><tr>${th("Rep", "left")}${th("Today")}${th("Revenue this month")}${th("Target")}${th("% of target")}${th("Needed per day")}${th("TLB")}${th("Billing eff.")}${th("Effective calls")}${th("On pace", "center")}</tr></thead>
<tbody>${rows.map((r) => rowHtml(r.name, r.m, r.today)).join("")}${rowHtml("Team total", total, totalToday, true)}</tbody>
</table></div>
<p style="margin:16px 0 0;font-size:12px;color:#64748b">Revenue = invoice line totals before VAT, Void and Draft left out. TLB = different items billed this month, Billing eff. = different customers billed, Effective calls = different customers called; each shown as done / monthly target. "Needed per day" = revenue still to reach the target ÷ working days left. "On pace" = how many of the 4 targets are on pace.</p>
<p style="margin:16px 0 0"><a href="${url}/admin" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:9px 16px;border-radius:8px;font-weight:600">Open the tracker</a></p>
</div>
<div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b">${syncLine} Sent automatically by the B2B Sales Tracker at ${esc(PROGRESS_EMAIL_LABEL)} (Manila).</div>
</div></body></html>`;

  const text = [
    subject, "",
    `Team revenue: ${peso(total.values.total)} of ${peso(total.target.values)} (${pctText(total.values.total, total.target.values)}). Sold today: ${peso(totalToday)}. Working days left: ${daysLeft}.`, "",
    ...rows.map((r) => `${r.name}: today ${peso(r.today)}, month ${peso(r.m.values.total)} (${pctText(r.m.values.total, r.m.target.values)}), TLB ${r.m.tlb.total}, billing ${r.m.billing.total}, calls ${r.m.calls.total}`),
    "", `Open the tracker: ${url}/admin`,
  ].join("\n");

  return { subject, html, text };
}

// ---------- sending ----------

export type SendResult = { status: "sent" | "failed" | "skipped"; id?: number; reason?: string };

/**
 * Sync Zoho if the last sync is older than 10 minutes, build the email, keep a copy, send it.
 * kind "scheduled": the cron; once per slot, only when switched on. "manual": the Send now button
 * (same recipients). "test": only to `testTo`.
 */
export async function sendProgressEmail(opts: { kind: "scheduled" | "manual" | "test"; triggeredBy?: number | null; testTo?: string; now?: Date }): Promise<SendResult> {
  const now = opts.now ?? new Date();
  if (!mailConfigured()) return { status: "skipped", reason: "Email is not set up (Zoho Mail sign-in missing)." };
  const settings = await getEmailSettings();
  const slot = opts.kind === "scheduled" ? currentEmailSlot(now) : null;
  if (opts.kind === "scheduled") {
    if (!slot) return { status: "skipped", reason: "No email is due before 12:00 nn." };
    if (!settings.enabled) return { status: "skipped", reason: "Scheduled emails are switched off." };
  }
  const { to, cc } = opts.kind === "test" ? { to: opts.testTo ? [opts.testTo] : [], cc: [] } : await recipients(settings);
  if (!to.length) return { status: "skipped", reason: "No recipient is set." };

  const d = db();
  // a run that died while sending: let the slot be tried again
  await d.update(s.emailLogs).set({ status: "failed", error: "Stopped before it finished sending." })
    .where(and(eq(s.emailLogs.status, "sending"), lt(s.emailLogs.createdAt, new Date(now.getTime() - 5 * 60_000))));
  if (slot) {
    const [done] = await d.select({ id: s.emailLogs.id }).from(s.emailLogs)
      .where(and(eq(s.emailLogs.slot, slot), eq(s.emailLogs.kind, "scheduled"), inArray(s.emailLogs.status, ["sending", "sent"]))).limit(1);
    if (done) return { status: "skipped", id: done.id, reason: `The ${slotLabel(slot)} email was already sent.` };
  }

  // fresh numbers: the sync at 11:55 / 3:55 normally ran already
  let last = await lastSuccessfulSync();
  let syncError: string | null = null;
  if (zohoConfigured() && (!last || now.getTime() - new Date(last.syncedAt).getTime() > 10 * 60_000)) {
    try {
      const { start, end } = syncWindow();
      await syncZohoInvoices({ start, end, triggeredBy: opts.triggeredBy ?? null, mode: "auto", since: await incrementalSince() });
      try { revalidateTag(DATA_TAG, { expire: 0 }); } catch { /* outside Next (a terminal script) */ }
      last = await lastSuccessfulSync();
    } catch (e) {
      syncError = e instanceof Error ? e.message : "unknown error";
    }
  }

  const mail = await buildProgressEmail({
    slot, syncedAt: last ? new Date(last.syncedAt) : null, syncError,
    note: opts.kind === "test" ? "Test email: only you received this one." : undefined,
  });
  const subject = opts.kind === "test" ? `[Test] ${mail.subject}` : mail.subject;

  const [log] = await d.insert(s.emailLogs).values({
    kind: opts.kind, slot, triggeredBy: opts.triggeredBy ?? null, subject, fromAddress: mailFrom(),
    toAddresses: to, ccAddresses: cc, html: mail.html, status: "sending", syncLogId: last?.id ?? null,
  }).onConflictDoNothing().returning({ id: s.emailLogs.id });
  if (!log) return { status: "skipped", reason: "Another run is sending this email." };

  try {
    const messageId = await sendMail({ to, cc, subject, html: mail.html, text: mail.text });
    await d.update(s.emailLogs).set({ status: "sent", sentAt: new Date(), messageId }).where(eq(s.emailLogs.id, log.id));
    return { status: "sent", id: log.id };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Sending failed";
    await d.update(s.emailLogs).set({ status: "failed", error }).where(eq(s.emailLogs.id, log.id));
    return { status: "failed", id: log.id, reason: error };
  }
}
