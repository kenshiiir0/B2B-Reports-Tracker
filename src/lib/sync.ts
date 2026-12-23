import { and, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import { db, s } from "@/db";
import {
  BRAND_ALIASES, CHANNEL_ALIASES, COMPANY_FETCH_LIMIT_WEB, DROP_STATUSES, EXCLUDED_ITEM_PREFIXES, HOSPITAL_CHANNEL, HOSPITAL_FETCH_LIMIT_WEB, KEEP_CHANNEL, NEW_BRANDS, SALESPERSON_PREFIX,
} from "./config";
import { syncWindow, weekBucketForDate } from "./period";
import { getInvoice, listInvoices, ZohoBudgetError, type ZohoInvoiceDetail, type ZohoInvoiceSummary } from "./zoho";

/** Progress for the on-screen bar: overall percent (0–100) and what is happening. */
export type SyncProgress = (pct: number, label: string) => void;

export type SyncResult = {
  syncLogId: number;
  fetched: number;
  upserted: number;
  unchanged: number;
  skipped: number;
  removed: number;
  unmapped: string[];
  /** Company ranking: other-department invoices stored/updated, and those left for the next run. */
  company: { updated: number; pending: number };
  /** Hospital Division page: invoices stored/updated, and those left for the next run. */
  hospital: { updated: number; pending: number };
};

const channelField = () => process.env.ZOHO_CHANNEL_FIELD || "cf_channel";

/** Channel from the list row (cf_* key) — undefined if the list doesn't carry it. */
function listChannel(inv: ZohoInvoiceSummary): string | undefined {
  const v = inv[channelField()] ?? inv[`${channelField()}_unformatted`];
  return typeof v === "string" && v ? v.trim().toUpperCase() : undefined;
}

function detailChannel(inv: ZohoInvoiceDetail): string | undefined {
  const cf = inv.custom_fields?.find(
    (f) => f.api_name === channelField() || f.label?.trim().toUpperCase() === "CHANNEL",
  );
  return typeof cf?.value === "string" ? cf.value.trim().toUpperCase() : listChannel(inv);
}

const isB2BSalesperson = (name?: string) =>
  !!name && name.trim().toUpperCase().startsWith(SALESPERSON_PREFIX.toUpperCase());

/** Row-level rule from the list call (cheap, before fetching details). */
function keepFromSummary(inv: ZohoInvoiceSummary) {
  if (DROP_STATUSES.includes(inv.status?.toLowerCase())) return false;
  const ch = listChannel(inv);
  if (ch) return ch === KEEP_CHANNEL;
  return isB2BSalesperson(inv.salesperson_name);
}

/** ₱0 lines are kept: the sheet counts them. */
function keepLine(li: { name: string }) {
  return !EXCLUDED_ITEM_PREFIXES.some((p) => li.name?.trim().toLowerCase().startsWith(p.toLowerCase()));
}

/** Department for the company ranking: the salesperson prefix ("RX | Ana" → RX), or null without one. */
export function channelOf(salesperson?: string): string | null {
  if (!salesperson?.includes("|")) return null;
  const p = salesperson.split("|")[0].trim().toUpperCase();
  return p ? CHANNEL_ALIASES[p] ?? p : null;
}

export function brandFor(itemName: string): string | null {
  const n = itemName.toLowerCase();
  return NEW_BRANDS.find((b) => [b.toLowerCase(), ...(BRAND_ALIASES[b] ?? [])].some((k) => n.includes(k))) ?? null;
}

async function aliasMap() {
  const rows = await db().select().from(s.userAliases);
  return new Map(rows.map((r) => [r.zohoName.trim().toLowerCase(), r.userId]));
}

/** Run a few promises at a time to stay under Zoho's rate limit. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>) {
  const results: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        results[idx] = await fn(items[idx]);
      }
    }),
  );
  return results;
}

/**
 * Pull invoices dated in [start, end] from Zoho Books, apply the B2B cleanup rules and upsert into Neon.
 * Invoices whose last_modified_time hasn't changed are not re-fetched (incremental), unless `full`
 * is set: use that after changing a cleanup rule, so stored invoices are rebuilt with it.
 */
export async function syncZohoInvoices(opts: {
  start: string;
  end: string;
  triggeredBy: number | null;
  mode: "manual" | "auto" | "cli" | "backfill";
  full?: boolean;
  /** Most other-department invoices to open this run (default: 300 on the web, all from the CLI). */
  companyLimit?: number;
  /** List only invoices changed after this time (see incrementalSince). Not with `full`. */
  since?: Date | null;
  onProgress?: SyncProgress;
}): Promise<SyncResult> {
  const progress: SyncProgress = opts.onProgress ?? (() => {});
  const since = opts.full ? null : opts.since ?? null;
  const d = db();
  const [log] = await d
    .insert(s.syncLogs)
    .values({ triggeredBy: opts.triggeredBy, mode: opts.mode, rangeStart: opts.start, rangeEnd: opts.end, status: "running", incremental: !!since })
    .returning({ id: s.syncLogs.id });

  try {
    const aliases = await aliasMap();
    progress(3, since ? "Asking Zoho Books for invoices changed since the last sync…" : "Reading the invoice list from Zoho Books…");
    const summaries = await listInvoices(opts.start, opts.end, since ?? undefined);

    const candidates = summaries.filter(keepFromSummary);
    const droppedIds = summaries.filter((i) => !keepFromSummary(i)).map((i) => i.invoice_id);

    // Incremental: compare last_modified_time with what we already have.
    const existing = candidates.length
      ? await d
          .select({ id: s.invoices.invoiceId, lm: s.invoices.lastModifiedTime })
          .from(s.invoices)
          .where(inArray(s.invoices.invoiceId, candidates.map((c) => c.invoice_id)))
      : [];
    const known = new Map(existing.map((e) => [e.id, e.lm?.getTime()]));
    const changed = opts.full
      ? candidates
      : candidates.filter((c) => known.get(c.invoice_id) !== new Date(c.last_modified_time).getTime());

    const unmapped = new Set<string>();
    const subTotals = new Map<string, number>(); // B2B details already opened, reused for the company ranking
    let upserted = 0;
    const lateDrops: string[] = [];
    let opened = 0;
    progress(10, changed.length ? `Opening ${changed.length} B2B invoice(s)…` : "No B2B changes");

    await mapLimit(changed, 4, async (summary) => {
      const inv = await getInvoice(summary.invoice_id);
      subTotals.set(inv.invoice_id, Number(inv.sub_total ?? 0));
      const ch = detailChannel(inv);
      if (ch ? ch !== KEEP_CHANNEL : !isB2BSalesperson(inv.salesperson_name)) {
        lateDrops.push(inv.invoice_id);
        return;
      }
      const sp = inv.salesperson_name?.trim() ?? "";
      const userId = aliases.get(sp.toLowerCase()) ?? null;
      if (!userId && sp) unmapped.add(sp);

      const lines = inv.line_items.filter(keepLine);

      await d
        .insert(s.customers)
        .values({ customerId: inv.customer_id, customerName: inv.customer_name, city: inv.billing_address?.city || null })
        .onConflictDoUpdate({
          target: s.customers.customerId,
          set: { customerName: inv.customer_name, city: inv.billing_address?.city || null },
        });

      const header = {
        invoiceNumber: inv.invoice_number,
        invoiceDate: inv.date,
        weekBucket: weekBucketForDate(inv.date),
        status: inv.status,
        customerId: inv.customer_id,
        customerName: inv.customer_name,
        userId,
        salespersonRaw: sp || null,
        subtotal: String(inv.sub_total ?? 0),
        total: String(inv.total ?? 0),
        balance: String(inv.balance ?? 0),
        lastModifiedTime: new Date(inv.last_modified_time),
      };

      // neon-http has no interactive transactions; batch runs these atomically in one request.
      await d.batch([
        d.insert(s.invoices).values({ invoiceId: inv.invoice_id, ...header })
          .onConflictDoUpdate({ target: s.invoices.invoiceId, set: header }),
        d.delete(s.invoiceItems).where(eq(s.invoiceItems.invoiceId, inv.invoice_id)),
        ...(lines.length
          ? [d.insert(s.invoiceItems).values(lines.map((li) => ({
              invoiceId: inv.invoice_id,
              productId: li.item_id ?? null,
              sku: li.sku || null,
              itemName: li.name,
              brand: brandFor(li.name),
              quantity: String(li.quantity ?? 0),
              itemPrice: String(li.rate ?? 0),
              itemTotal: String(li.item_total ?? 0),
            })))]
          : []),
      ]);
      upserted++;
      progress(10 + Math.round((++opened / changed.length) * 40), `B2B invoices ${opened} of ${changed.length}`);
    });

    // An invoice that was B2B/active before but is now void/draft/other channel must disappear.
    const toRemove = [...droppedIds, ...lateDrops];
    let removed = 0;
    if (toRemove.length) {
      const del = await d.delete(s.invoices).where(inArray(s.invoices.invoiceId, toRemove)).returning({ id: s.invoices.invoiceId });
      removed = del.length;
    }

    // Before the company ranking, which then reuses the amounts opened here instead of asking Zoho twice.
    const webRun = opts.mode === "manual" || opts.mode === "auto";
    const otherLimit = opts.companyLimit ?? (webRun ? COMPANY_FETCH_LIMIT_WEB : Infinity);
    let hospital = { updated: 0, pending: 0 };
    try {
      hospital = await syncHospitalInvoices(
        { ...opts, incremental: !!since, limit: webRun ? Math.min(otherLimit, HOSPITAL_FETCH_LIMIT_WEB) : otherLimit },
        summaries, subTotals, progress,
      );
    } catch (e) {
      if (e instanceof ZohoBudgetError) throw e;
      console.error("Hospital Division sync failed; B2B and the company ranking continue:", e); // never blocks B2B
    }

    const company = await syncCompanyInvoices(
      { ...opts, companyLimit: Math.max(0, otherLimit - hospital.updated), incremental: !!since }, summaries, subTotals, progress,
    );
    progress(98, "Saving…");

    const result: SyncResult = {
      syncLogId: log.id,
      fetched: summaries.length,
      upserted,
      unchanged: candidates.length - changed.length,
      skipped: summaries.length - candidates.length + lateDrops.length,
      removed,
      unmapped: [...unmapped],
      company,
      hospital,
    };
    await d.update(s.syncLogs).set({
      status: "success",
      invoicesFetched: result.fetched,
      invoicesUpserted: result.upserted,
      invoicesSkipped: result.skipped,
      unmappedSalespeople: result.unmapped,
    }).where(eq(s.syncLogs.id, log.id));
    return result;
  } catch (e) {
    await d.update(s.syncLogs)
      .set({ status: "error", errorMessage: e instanceof Error ? e.message : String(e) })
      .where(eq(s.syncLogs.id, log.id));
    throw e;
  }
}

/**
 * Hospital Division page: header and line items of every HOSP invoice in [start, end], in their own tables.
 * Opens only new/changed invoices (or all with `full`), at most `limit`; the next full listing continues.
 */
async function syncHospitalInvoices(
  opts: { start: string; end: string; full?: boolean; incremental: boolean; limit: number },
  summaries: ZohoInvoiceSummary[],
  subTotals: Map<string, number>,
  progress: SyncProgress,
) {
  const d = db();
  const keep = summaries.filter((i) =>
    !DROP_STATUSES.includes(i.status?.toLowerCase()) && channelOf(i.salesperson_name) === HOSPITAL_CHANNEL);
  const listedIds = summaries.map((i) => i.invoice_id);
  const stored = opts.incremental && !listedIds.length ? [] : await d
    .select({ id: s.hospitalInvoices.invoiceId, lm: s.hospitalInvoices.lastModifiedTime })
    .from(s.hospitalInvoices)
    .where(opts.incremental
      ? inArray(s.hospitalInvoices.invoiceId, listedIds)
      : and(gte(s.hospitalInvoices.invoiceDate, opts.start), lte(s.hospitalInvoices.invoiceDate, opts.end)));

  // Voided, deleted or moved to another department: remove first, so a part-way stop can't leave them counted.
  const live = new Set(keep.map((i) => i.invoice_id));
  const listed = new Set(listedIds);
  const gone = stored.filter((r) => !live.has(r.id) && (!opts.incremental || listed.has(r.id))).map((r) => r.id);
  if (gone.length) await d.delete(s.hospitalInvoices).where(inArray(s.hospitalInvoices.invoiceId, gone));

  const known = new Map(stored.map((r) => [r.id, r.lm?.getTime()]));
  const stale = opts.full ? keep : keep.filter((i) => known.get(i.invoice_id) !== new Date(i.last_modified_time).getTime());
  const todo = stale.slice(0, opts.limit);
  let updated = 0;
  await mapLimit(todo, 4, async (summary) => {
    const inv = await getInvoice(summary.invoice_id);
    const header = {
      invoiceNumber: inv.invoice_number,
      invoiceDate: inv.date,
      status: inv.status,
      customerId: inv.customer_id || null,
      customerName: inv.customer_name,
      salesperson: (inv.salesperson_name ?? summary.salesperson_name ?? "").trim(),
      amount: String(inv.sub_total ?? 0),
      total: String(inv.total ?? 0),
      balance: String(inv.balance ?? 0),
      lastModifiedTime: new Date(summary.last_modified_time),
    };
    await d.batch([
      d.insert(s.hospitalInvoices).values({ invoiceId: inv.invoice_id, ...header })
        .onConflictDoUpdate({ target: s.hospitalInvoices.invoiceId, set: header }),
      d.delete(s.hospitalInvoiceItems).where(eq(s.hospitalInvoiceItems.invoiceId, inv.invoice_id)),
      ...(inv.line_items.length
        ? [d.insert(s.hospitalInvoiceItems).values(inv.line_items.map((li) => ({
            invoiceId: inv.invoice_id,
            itemName: li.name,
            quantity: String(li.quantity ?? 0),
            itemTotal: String(li.item_total ?? 0),
          })))]
        : []),
    ]);
    subTotals.set(inv.invoice_id, Number(inv.sub_total ?? 0));
    progress(50, `Hospital Division invoices ${++updated} of ${todo.length}`);
  });
  return { updated, pending: stale.length - todo.length };
}

/**
 * Company ranking: keep date, channel and net amount of every department's invoices in [start, end].
 * Opens only new/changed invoices (or all with `full`); web runs stop at COMPANY_FETCH_LIMIT_WEB
 * and the next run continues. Rows whose invoice was voided, deleted or moved out of the range go.
 */
async function syncCompanyInvoices(
  opts: { start: string; end: string; mode: "manual" | "auto" | "cli" | "backfill"; full?: boolean; companyLimit?: number; incremental: boolean },
  summaries: ZohoInvoiceSummary[],
  subTotals: Map<string, number>,
  progress: SyncProgress,
) {
  const d = db();
  const keep = summaries
    .filter((i) => !DROP_STATUSES.includes(i.status?.toLowerCase()))
    .map((i) => ({ i, channel: channelOf(i.salesperson_name) }))
    .filter((x): x is { i: ZohoInvoiceSummary; channel: string } => !!x.channel);

  // Incremental runs read back only the listed invoices; a full listing reads the whole range to find deletions.
  const listedIds = summaries.map((i) => i.invoice_id);
  const stored = opts.incremental && !listedIds.length ? [] : await d
    .select({ id: s.companyInvoices.invoiceId, lm: s.companyInvoices.lastModifiedTime, ch: s.companyInvoices.channel })
    .from(s.companyInvoices)
    .where(opts.incremental
      ? inArray(s.companyInvoices.invoiceId, listedIds)
      : and(gte(s.companyInvoices.invoiceDate, opts.start), lte(s.companyInvoices.invoiceDate, opts.end)));
  const known = new Map(stored.map((r) => [r.id, r]));

  const stale = opts.full
    ? keep
    : keep.filter(({ i, channel }) => {
        const k = known.get(i.invoice_id);
        return !k || k.ch !== channel || k.lm?.getTime() !== new Date(i.last_modified_time).getTime();
      });
  const limit = opts.companyLimit ?? (opts.mode === "manual" || opts.mode === "auto" ? COMPANY_FETCH_LIMIT_WEB : Infinity);
  const needDetail = stale.filter(({ i }) => !subTotals.has(i.invoice_id));
  const fetchNow = new Set(needDetail.slice(0, limit).map(({ i }) => i.invoice_id));
  const todo = stale.filter(({ i }) => subTotals.has(i.invoice_id) || fetchNow.has(i.invoice_id));

  const toOpen = todo.filter(({ i }) => !subTotals.has(i.invoice_id));
  let opened = 0;
  progress(50, toOpen.length ? `Opening ${toOpen.length} invoice(s) from other departments…` : "Company ranking up to date");
  // Stopped part-way (e.g. the history load's daily-call floor): keep what was opened, then stop.
  let stoppedBy: unknown = null;
  try {
    await mapLimit(toOpen, 4, async ({ i }) => {
      if (stoppedBy) return;
      try {
        subTotals.set(i.invoice_id, Number((await getInvoice(i.invoice_id)).sub_total ?? 0));
      } catch (e) {
        stoppedBy ??= e;
        return;
      }
      progress(50 + Math.round((++opened / toOpen.length) * 45), `Other departments ${opened} of ${toOpen.length}`);
    });
  } catch (e) {
    stoppedBy ??= e;
  }

  const rows = todo.filter(({ i }) => subTotals.has(i.invoice_id)).map(({ i, channel }) => ({
    invoiceId: i.invoice_id,
    invoiceDate: i.date,
    channel,
    amount: String(subTotals.get(i.invoice_id) ?? 0),
    lastModifiedTime: new Date(i.last_modified_time),
  }));
  for (let k = 0; k < rows.length; k += 500) {
    await d.insert(s.companyInvoices).values(rows.slice(k, k + 500)).onConflictDoUpdate({
      target: s.companyInvoices.invoiceId,
      set: {
        invoiceDate: sql`excluded.invoice_date`, channel: sql`excluded.channel`,
        amount: sql`excluded.amount`, lastModifiedTime: sql`excluded.last_modified_time`,
      },
    });
  }

  if (stoppedBy) throw stoppedBy;

  // Listed but no longer counted (voided, prefix removed) always go; unlisted rows go only on a full listing.
  const live = new Set(keep.map(({ i }) => i.invoice_id));
  const listed = new Set(listedIds);
  const gone = stored.filter((r) => !live.has(r.id) && (!opts.incremental || listed.has(r.id))).map((r) => r.id);
  if (gone.length) await d.delete(s.companyInvoices).where(inArray(s.companyInvoices.invoiceId, gone));

  // Per month: are all departments in? A full listing decides it; a "changed since" list can only spoil it.
  const todoIds = new Set(todo.map(({ i }) => i.invoice_id));
  const left = new Map<string, number>();
  for (const { i } of stale) if (!todoIds.has(i.invoice_id)) left.set(i.date.slice(0, 7), (left.get(i.date.slice(0, 7)) ?? 0) + 1);
  const months = opts.incremental ? [...left.keys()] : monthsIn(opts.start, opts.end);
  if (months.length) {
    await d.insert(s.companyMonths)
      .values(months.map((month) => ({ month, complete: !left.get(month), pending: left.get(month) ?? 0, checkedAt: new Date() })))
      .onConflictDoUpdate({
        target: s.companyMonths.month,
        set: { complete: sql`excluded.complete`, pending: sql`excluded.pending`, checkedAt: sql`excluded.checked_at` },
      });
  }

  return { updated: rows.length, pending: stale.length - todo.length };
}

/** "YYYY-MM" of every month from start to end (dates YYYY-MM-DD). */
function monthsIn(start: string, end: string) {
  const out: string[] = [];
  for (let [y, m] = start.split("-").map(Number); y * 12 + m <= Number(end.slice(0, 4)) * 12 + Number(end.slice(5, 7)); m === 12 ? (y++, m = 1) : m++) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return out;
}

/** After a new alias is added, attach previously unmapped invoices to the rep. */
export async function reassignByAlias(zohoName: string, userId: number) {
  await db()
    .update(s.invoices)
    .set({ userId })
    .where(sql`lower(trim(${s.invoices.salespersonRaw})) = lower(trim(${zohoName}))`);
}

/**
 * Where an incremental sync can start: the last successful sync minus a 10-minute margin, if a full
 * listing ran in the past 24 h. Otherwise null, so this run lists everything once (catches invoices
 * deleted in Zoho, which a "changed since" list can't show). Also null while the company ranking for
 * last/this month is incomplete (see company_months).
 */
export async function incrementalSince(): Promise<Date | null> {
  const d = db();
  // History back-fills cover old months only, so they say nothing about the current window.
  const [last] = await d.select({ at: s.syncLogs.syncedAt }).from(s.syncLogs)
    .where(and(eq(s.syncLogs.status, "success"), ne(s.syncLogs.mode, "backfill"))).orderBy(sql`${s.syncLogs.syncedAt} desc`).limit(1);
  const [lastFull] = await d.select({ at: s.syncLogs.syncedAt }).from(s.syncLogs)
    .where(and(eq(s.syncLogs.status, "success"), eq(s.syncLogs.incremental, false), ne(s.syncLogs.mode, "backfill")))
    .orderBy(sql`${s.syncLogs.syncedAt} desc`).limit(1);
  if (!last || !lastFull || Date.now() - lastFull.at.getTime() > 24 * 3600_000) return null;
  // A "changed since" list can't tell when a month becomes complete: list in full while one isn't.
  const { start, end } = syncWindow();
  const open = await d.select({ m: s.companyMonths.month }).from(s.companyMonths)
    .where(and(eq(s.companyMonths.complete, false), gte(s.companyMonths.month, start.slice(0, 7)), lte(s.companyMonths.month, end.slice(0, 7))));
  if (open.length) return null;
  return new Date(last.at.getTime() - 10 * 60_000);
}

export async function lastSuccessfulSync() {
  const [row] = await db()
    .select()
    .from(s.syncLogs)
    .where(and(eq(s.syncLogs.status, "success"), ne(s.syncLogs.mode, "backfill")))
    .orderBy(sql`${s.syncLogs.syncedAt} desc`)
    .limit(1);
  return row ?? null;
}

/** A history back-fill that is still running (progress saved in the last 3 minutes), for the on-screen bar. */
export async function runningBackfill() {
  const [row] = await db()
    .select({ id: s.syncLogs.id, pct: s.syncLogs.progressPct, label: s.syncLogs.progressLabel, at: s.syncLogs.progressAt, status: s.syncLogs.status })
    .from(s.syncLogs)
    .where(and(eq(s.syncLogs.mode, "backfill"), sql`${s.syncLogs.progressAt} > now() - interval '3 minutes'`))
    .orderBy(sql`${s.syncLogs.progressAt} desc`)
    .limit(1);
  return row ?? null;
}
