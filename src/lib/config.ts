/**
 * Business rules in one place. Edit here when the rules change.
 */

/**
 * Invoice statuses dropped by the sync (Zoho API values, lowercase).
 * Kept: Closed (API "paid"), Open ("sent" / "viewed" / "unpaid"), "overdue", "partially_paid".
 * Approval states are dropped too because the invoice isn't issued yet.
 */
export const DROP_STATUSES = ["void", "draft", "pending_approval", "approved"];

/** Only this channel is kept. Others (RX, HOSP, B2C, BID, CLIDP, MT) are skipped. */
export const KEEP_CHANNEL = "B2B";
export const SALESPERSON_PREFIX = "B2B |";

/**
 * Company ranking: a department (channel) is the Zoho salesperson's prefix before "|", e.g. "RX | Ana" → RX.
 * Prefixes listed here are grouped under another channel, as in the team's export pivot.
 * Salespeople without a prefix are left out of the ranking.
 */
export const CHANNEL_ALIASES: Record<string, string> = { HOS: "HOSP", TELESALES: "HOSP" };

/** Web syncs (60 s limit on Vercel) open at most this many other-department invoices; the rest wait for the next run. */
export const COMPANY_FETCH_LIMIT_WEB = 300;

/** The company-ranking channel shown on the Hospital Division page. */
export const HOSPITAL_CHANNEL = "HOSP";
/** Of those 300, at most this many go to Hospital Division invoices. */
export const HOSPITAL_FETCH_LIMIT_WEB = 150;

/**
 * Line items to drop (item-name prefixes). Empty: the TST sheet counts every line, including
 * "Packaging :" and ₱0 lines (decided 2026-12-07). Add a prefix here to drop a line type again.
 */
export const EXCLUDED_ITEM_PREFIXES: string[] = [];

/** New Brands matrix. Matching is case-insensitive "item name contains". */
export const NEW_BRANDS = [
  "PazoGet", "IohexiGet", "MethoGet", "MyxiGet", "CefazoGet", "VancoGet", "Sevelamer", "Beltro",
] as const;

/**
 * Item-name fragments (case-insensitive) that count toward each New Brand, when the item name
 * doesn't contain the brand name itself. Zoho sells Sevelamer as "SevelaMed" and "SevelaGet 800".
 */
export const BRAND_ALIASES: Partial<Record<(typeof NEW_BRANDS)[number], string[]>> = {
  Sevelamer: ["sevela"],
};

export const STRETCH_FACTOR = 1.1; // the "110%" target = 100% target × 1.1

/** Effective Calls target per rep per month (set by management; the sheet's own cell is not used). */
export const CALLS_TARGET_PER_MONTH = 1440;


export const TIMEZONE = "Asia/Manila";
