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

export const STRETCH_FACTOR = 1.1;

/** Default for the admin toggle "Exclude unsuccessful calls from Effective Calls". */
export const UNSUCCESSFUL_OUTCOMES = ["Line Busy / Unattended"];

/** Auto-sync on admin dashboard load if the last successful sync is older than this. */
export const AUTO_SYNC_AFTER_MINUTES = 30;

export const TIMEZONE = "Asia/Manila";
