import { sql } from "drizzle-orm";
import {
  pgTable, pgEnum, serial, text, integer, boolean, numeric, timestamp, date, jsonb,
  uniqueIndex, index,
} from "drizzle-orm/pg-core";

// "hr" is no longer used (HR role removed 2026-12-07); it stays in the database type so no migration is needed.
// "superadmin" (added 2026-12-09) can open every page and is the only role that manages accounts.
export const roleEnum = pgEnum("role", ["rep", "hr", "admin", "superadmin"]);
export const weekEnum = pgEnum("week_bucket", ["W1", "W2", "W3", "W4"]);

// ---------- users ----------
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  shortName: text("short_name").notNull(), // nickname — used as column header on the team views
  email: text("email").notNull().unique(),
  /** Where the app sends this person email; set on My profile or Manage Accounts. Empty = the sign-in email. */
  workEmail: text("work_email"),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("rep"),
  zohoSalespersonName: text("zoho_salesperson_name"), // primary Zoho tag (informational; mapping lives in user_aliases)
  isActive: boolean("is_active").notNull().default(true),
  /** Counts as a sales rep (own column on the trackers, own "My" pages), whatever the role: an admin can also sell. Always true for role "rep". */
  isRep: boolean("is_rep").notNull().default(false),
  // sign-in protection: 5 wrong passwords in a row lock the account for 15 minutes (see auth.ts)
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  // set by scripts/reset-passwords.ts; the user must pick their own password before using the app
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  // per-account page access on top of the role's defaults (keys from src/lib/access.ts); set on Manage Accounts
  accessGrants: text("access_grants").array().notNull().default(sql`'{}'::text[]`),
  accessDenies: text("access_denies").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Zoho "Sales Person" string -> app user. Several aliases may point to one user.
export const userAliases = pgTable("user_aliases", {
  id: serial("id").primaryKey(),
  zohoName: text("zoho_name").notNull().unique(), // stored exactly as Zoho sends it, matched case-insensitively
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
});

// ---------- targets (one row per rep per month; quarter is derived for reporting) ----------
export const targets = pgTable("targets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  quarter: integer("quarter").notNull(),
  month: integer("month").notNull(), // 1-12
  valuesTarget: numeric("values_target", { precision: 14, scale: 2 }).notNull().default("0"),
  tlbTarget: integer("tlb_target").notNull().default(0),
  billingEffTarget: integer("billing_eff_target").notNull().default(0),
  callsTarget: integer("calls_target").notNull().default(0),
  newBrandsTargets: jsonb("new_brands_targets").$type<Record<string, number>>().notNull().default({}),
  updatedBy: integer("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("targets_user_period").on(t.userId, t.year, t.month)]);

// Weekly commitments (CMT) typed in by reps
export const commitments = pgTable("commitments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  weekBucket: weekEnum("week_bucket").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("commitments_user_week").on(t.userId, t.year, t.month, t.weekBucket)]);

// ---------- Zoho mirror ----------
export const customers = pgTable("customers", {
  customerId: text("customer_id").primaryKey(), // Zoho contact_id
  customerName: text("customer_name").notNull(),
  city: text("city"),
  assignedUserId: integer("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
});

export const invoices = pgTable("invoices", {
  invoiceId: text("invoice_id").primaryKey(), // Zoho invoice_id
  invoiceNumber: text("invoice_number").notNull(),
  invoiceDate: date("invoice_date").notNull(),
  weekBucket: weekEnum("week_bucket").notNull(),
  status: text("status").notNull(),
  customerId: text("customer_id").references(() => customers.customerId),
  customerName: text("customer_name").notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  salespersonRaw: text("salesperson_raw"), // kept so unmapped invoices can be re-assigned later
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
  balance: numeric("balance", { precision: 14, scale: 2 }).notNull().default("0"),
  lastModifiedTime: timestamp("last_modified_time", { withTimezone: true }),
}, (t) => [
  index("invoices_date_idx").on(t.invoiceDate),
  index("invoices_user_idx").on(t.userId),
]);

export const invoiceItems = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: text("invoice_id").notNull().references(() => invoices.invoiceId, { onDelete: "cascade" }),
  productId: text("product_id"),
  sku: text("sku"),
  itemName: text("item_name").notNull(),
  brand: text("brand"),
  quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull().default("0"),
  itemPrice: numeric("item_price", { precision: 14, scale: 2 }).notNull().default("0"),
  itemTotal: numeric("item_total", { precision: 14, scale: 2 }).notNull().default("0"),
}, (t) => [index("invoice_items_invoice_idx").on(t.invoiceId)]);


/**
 * Every department's invoices, reduced to what the company ranking needs: date, channel, amount.
 * No customer, salesperson or line items: other departments are only read to rank B2B.
 */
export const companyInvoices = pgTable("company_invoices", {
  invoiceId: text("invoice_id").primaryKey(), // Zoho invoice_id
  invoiceDate: date("invoice_date").notNull(),
  channel: text("channel").notNull(), // salesperson prefix, mapped by CHANNEL_ALIASES (HOS/TeleSales → HOSP)
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(), // Zoho sub_total = sum of line Item Total, net of VAT
  lastModifiedTime: timestamp("last_modified_time", { withTimezone: true }),
}, (t) => [index("company_invoices_date_idx").on(t.invoiceDate)]);

/**
 * Hospital Division (salesperson prefixes HOS and TeleSales = "HOSP" in the company ranking), with customer and
 * products, for the Hospital Division page. Kept apart from `invoices`, so no B2B number can change.
 */
export const hospitalInvoices = pgTable("hospital_invoices", {
  invoiceId: text("invoice_id").primaryKey(), // Zoho invoice_id
  invoiceNumber: text("invoice_number").notNull(),
  invoiceDate: date("invoice_date").notNull(),
  status: text("status").notNull(),
  customerId: text("customer_id"),
  customerName: text("customer_name").notNull(),
  salesperson: text("salesperson").notNull(), // as in Zoho, e.g. "HOS | LAGUNA"
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull().default("0"), // Zoho sub_total, net of VAT
  total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"), // with VAT
  balance: numeric("balance", { precision: 14, scale: 2 }).notNull().default("0"), // unpaid, with VAT
  lastModifiedTime: timestamp("last_modified_time", { withTimezone: true }),
}, (t) => [index("hospital_invoices_date_idx").on(t.invoiceDate)]);

export const hospitalInvoiceItems = pgTable("hospital_invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: text("invoice_id").notNull().references(() => hospitalInvoices.invoiceId, { onDelete: "cascade" }),
  itemName: text("item_name").notNull(),
  quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull().default("0"),
  itemTotal: numeric("item_total", { precision: 14, scale: 2 }).notNull().default("0"),
}, (t) => [index("hospital_items_invoice_idx").on(t.invoiceId)]);

// ---------- call logger ----------
// Only effective calls are logged and the form has no outcome picker (since 2026-12-09).
// Older rows keep their stored outcome (e.g. "Logged via Google Form").
export const CALL_OUTCOME = "Effective call";

export const callLogs = pgTable("call_logs", {
  id: serial("id").primaryKey(),
  loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  weekBucket: weekEnum("week_bucket").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerId: text("customer_id").references(() => customers.customerId, { onDelete: "set null" }),
  hospitalName: text("hospital_name").notNull(),
  outcome: text("outcome").notNull(),
  remarks: text("remarks"),
}, (t) => [index("call_logs_user_idx").on(t.userId, t.loggedAt)]);

// ---------- sync audit ----------
export const syncLogs = pgTable("sync_logs", {
  id: serial("id").primaryKey(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  triggeredBy: integer("triggered_by").references(() => users.id, { onDelete: "set null" }),
  mode: text("mode").notNull().default("manual"), // manual | auto | cli | backfill (history load, see scripts/backfill.ts)
  rangeStart: date("range_start"),
  rangeEnd: date("range_end"),
  invoicesFetched: integer("invoices_fetched").notNull().default(0),
  invoicesUpserted: integer("invoices_upserted").notNull().default(0),
  invoicesSkipped: integer("invoices_skipped").notNull().default(0),
  unmappedSalespeople: jsonb("unmapped_salespeople").$type<string[]>().notNull().default([]),
  status: text("status").notNull(), // running | success | error
  errorMessage: text("error_message"),
  /** Listed only invoices changed since the previous sync (false = full listing of the range). */
  incremental: boolean("incremental").notNull().default(false),
  /** Live progress of a long run (the history back-fill), for the on-screen bar. */
  progressPct: integer("progress_pct"),
  progressLabel: text("progress_label"),
  progressAt: timestamp("progress_at", { withTimezone: true }),
});

// ---------- small admin-controlled settings ----------
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export type User = typeof users.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
export type WeekBucket = (typeof weekEnum.enumValues)[number];

/**
 * Whether the company ranking has every department's invoices for a month ("2026-11"). Set by a sync
 * that listed the whole month; the ranking for an incomplete month is hidden instead of shown wrong.
 */
export const companyMonths = pgTable("company_months", {
  month: text("month").primaryKey(),
  complete: boolean("complete").notNull(),
  /** Other-department invoices still to open. */
  pending: integer("pending").notNull().default(0),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every progress email the app sent or tried to send (lib/progress-email.ts), with the exact HTML, so the super
 * admin's "Sent Emails" page has the copy and the history. One scheduled email per slot ("2026-12-09 12:00"):
 * a partial unique index on slot (status sending/sent) stops two runs from sending the same slot twice.
 */
export const emailLogs = pgTable("email_logs", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  kind: text("kind").notNull(), // scheduled | manual | test
  slot: text("slot"), // Manila "YYYY-MM-DD HH:MM" for scheduled emails
  triggeredBy: integer("triggered_by").references(() => users.id, { onDelete: "set null" }),
  subject: text("subject").notNull(),
  fromAddress: text("from_address").notNull(),
  toAddresses: jsonb("to_addresses").$type<string[]>().notNull().default([]),
  ccAddresses: jsonb("cc_addresses").$type<string[]>().notNull().default([]),
  html: text("html").notNull(),
  status: text("status").notNull(), // sending | sent | failed
  error: text("error"),
  messageId: text("message_id"),
  /** Numbers as of this Zoho sync. */
  syncLogId: integer("sync_log_id").references(() => syncLogs.id, { onDelete: "set null" }),
}, (t) => [
  index("email_logs_created_idx").on(t.createdAt),
  uniqueIndex("email_logs_slot_once").on(t.slot).where(sql`kind = 'scheduled' and status in ('sending', 'sent')`),
]);

// Every change made on the Targets page (targets and weekly CMT): one row per changed number.
// Rows from one Save share a batch id, so the history page can show each save as one entry.
export const targetChanges = pgTable("target_changes", {
  id: serial("id").primaryKey(),
  batchId: text("batch_id").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  changedBy: integer("changed_by").references(() => users.id, { onDelete: "set null" }),
  /** save | copy | cmt */
  kind: text("kind").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  /** The rep whose target changed. */
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** values | tlb | billing | calls | nb:<brand> | cmt:W1..W4 */
  field: text("field").notNull(),
  oldValue: numeric("old_value", { precision: 14, scale: 2 }),
  newValue: numeric("new_value", { precision: 14, scale: 2 }).notNull(),
}, (t) => [
  index("target_changes_period_idx").on(t.year, t.month, t.changedAt),
  index("target_changes_batch_idx").on(t.batchId),
]);
