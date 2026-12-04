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

/** Line items to drop so product counts stay accurate. */
export const EXCLUDED_ITEM_PREFIXES = ["Packaging :"];

/** Zoho "Sales Person" -> short name of the app user (seeded into user_aliases). */
export const DEFAULT_ALIASES: Record<string, string> = {
  "B2B | Fritzie Rosann Mier": "Fritzie",
  "B2B | Pillow": "Pillow",
  "B2B | LONIE": "Lonie",
  "B2B | FLOREMEL TAN MEDINA": "Flori",
  "B2B | KHAYZEE": "Khayzee",
  "B2B | FAITH": "Faith",
  // Joanna: add in Admin > Aliases once her Zoho tag appears.
};

/** New Brands matrix. Matching is case-insensitive "item name contains". */
export const NEW_BRANDS = [
  "PazoGet", "IohexiGet", "MethoGet", "MyxiGet", "CefazoGet", "VancoGet", "Sevelamer", "Beltro",
] as const;

export const STRETCH_FACTOR = 1.1;

/** Default for the admin toggle "Exclude unsuccessful calls from Effective Calls". */
export const UNSUCCESSFUL_OUTCOMES = ["Line Busy / Unattended"];

/** Auto-sync on admin dashboard load if the last successful sync is older than this. */
export const AUTO_SYNC_AFTER_MINUTES = 30;

export const TIMEZONE = "Asia/Manila";
