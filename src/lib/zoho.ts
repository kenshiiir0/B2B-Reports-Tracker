/** Minimal Zoho Books v3 client (read-only). */

export type ZohoInvoiceSummary = {
  invoice_id: string;
  invoice_number: string;
  date: string; // YYYY-MM-DD
  status: string;
  customer_id: string;
  customer_name: string;
  salesperson_name?: string;
  total: number;
  balance: number;
  last_modified_time: string;
  [key: string]: unknown; // list responses include custom fields as cf_* keys
};

export type ZohoLineItem = {
  item_id?: string;
  sku?: string;
  name: string;
  quantity: number;
  rate: number;
  item_total: number;
};

export type ZohoInvoiceDetail = ZohoInvoiceSummary & {
  sub_total: number;
  line_items: ZohoLineItem[];
  custom_fields?: { api_name?: string; label?: string; value?: unknown }[];
  billing_address?: { city?: string };
};

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set. Add Zoho credentials to .env.local (see .env.example).`);
  return v;
};

export function zohoConfigured() {
  return ["ZOHO_CLIENT_ID", "ZOHO_CLIENT_SECRET", "ZOHO_REFRESH_TOKEN", "ZOHO_ORGANIZATION_ID"].every((k) => !!process.env[k]);
}

let cached: { token: string; expires: number } | undefined;

async function accessToken() {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const accounts = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.com";
  const params = new URLSearchParams({
    refresh_token: env("ZOHO_REFRESH_TOKEN"),
    client_id: env("ZOHO_CLIENT_ID"),
    client_secret: env("ZOHO_CLIENT_SECRET"),
    grant_type: "refresh_token",
  });
  const res = await fetch(`${accounts}/oauth/v2/token`, { method: "POST", body: params });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!json.access_token) throw new Error(`Zoho token refresh failed: ${json.error ?? res.status}`);
  cached = { token: json.access_token, expires: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return cached.token;
}

/**
 * Zoho Books allows ~10,000 calls a day for the whole organization (header x-rate-limit-limit), shared with
 * Inventory, Expense and other integrations. A history load sets a floor so it stops while plenty is left.
 */
let callFloor: number | null = null;
let remaining: number | null = null;
export function setDailyCallFloor(n: number | null) { callFloor = n; }
export const zohoCallsRemaining = () => remaining;
export class ZohoBudgetError extends Error {}

async function zget<T>(path: string, query: Record<string, string> = {}, attempt = 0): Promise<T> {
  if (callFloor !== null && remaining !== null && remaining <= callFloor) {
    throw new ZohoBudgetError(`Zoho daily API limit: only ${remaining} calls left for the organization today`);
  }
  const base = process.env.ZOHO_API_URL || "https://www.zohoapis.com/books/v3";
  const qs = new URLSearchParams({ organization_id: env("ZOHO_ORGANIZATION_ID"), ...query });
  const res = await fetch(`${base}${path}?${qs}`, {
    headers: { Authorization: `Zoho-oauthtoken ${await accessToken()}` },
    cache: "no-store",
  });
  const left = Number(res.headers.get("x-rate-limit-remaining"));
  if (res.headers.has("x-rate-limit-remaining") && Number.isFinite(left)) remaining = left;
  if (res.status === 429 && attempt < 4) {
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1))); // Zoho: ~100 requests/min/org
    return zget<T>(path, query, attempt + 1);
  }
  const json = (await res.json()) as T & { code?: number; message?: string };
  if (!res.ok || (json.code !== undefined && json.code !== 0)) {
    throw new Error(`Zoho ${path} failed (${res.status}): ${json.message ?? "unknown error"}`);
  }
  return json;
}

/** Zoho's last_modified_time format, in Manila time: 2026-12-09T08:30:00+0800 */
function zohoTime(d: Date) {
  return new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 19) + "+0800";
}

/**
 * All invoices dated in [start, end], following pagination. With `since`, only those changed
 * (created, edited, voided) after that time: a sync then lists a handful instead of the whole range.
 */
export async function listInvoices(start: string, end: string, since?: Date) {
  const all: ZohoInvoiceSummary[] = [];
  for (let page = 1; ; page++) {
    const r = await zget<{ invoices: ZohoInvoiceSummary[]; page_context?: { has_more_page?: boolean } }>(
      "/invoices",
      {
        date_start: start, date_end: end, page: String(page), per_page: "200", sort_column: "date",
        ...(since ? { last_modified_time: zohoTime(since) } : {}),
      },
    );
    all.push(...r.invoices);
    if (!r.page_context?.has_more_page) break;
  }
  return all;
}

export async function getInvoice(invoiceId: string) {
  const r = await zget<{ invoice: ZohoInvoiceDetail }>(`/invoices/${invoiceId}`);
  return r.invoice;
}
