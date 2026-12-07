/**
 * Connect the app to Zoho Books (one-time setup), then test the connection.
 *
 *   npm run zoho:connect -- --url        print the consent link (server-based client)
 *   npm run zoho:connect -- "<url>"      after Accept: the redirected URL (or a bare code) →
 *                                        refresh token saved in .env.local, then test
 *   npm run zoho:connect -- --check      test only: token refresh + this month's invoice counts
 *
 * Needs ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_ORGANIZATION_ID (and ZOHO_REDIRECT_URI for a
 * server-based client) in .env.local first.
 * Prints counts only, never the secrets.
 */
import { config } from "dotenv";
import fs from "node:fs";

const ENV_FILE = ".env.local";
config({ path: ENV_FILE });

const accounts = () => process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.com";
const api = () => process.env.ZOHO_API_URL || "https://www.zohoapis.com/books/v3";

function need(k: string) {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is empty in ${ENV_FILE}. Paste it from the Zoho API Console first.`);
  return v;
}

function saveEnv(key: string, value: string) {
  const text = fs.readFileSync(ENV_FILE, "utf8");
  const line = `${key}="${value}"`;
  const re = new RegExp(`^${key}=.*$`, "m");
  fs.writeFileSync(ENV_FILE, re.test(text) ? text.replace(re, line) : `${text.trimEnd()}\n${line}\n`);
  process.env[key] = value;
}

const SCOPE = "ZohoBooks.invoices.READ";

/** Server-based client: the consent link to open in the browser. */
function consentUrl() {
  const qs = new URLSearchParams({
    scope: SCOPE,
    client_id: need("ZOHO_CLIENT_ID"),
    response_type: "code",
    access_type: "offline", // needed to get a refresh token
    prompt: "consent",
    redirect_uri: need("ZOHO_REDIRECT_URI"),
  });
  return `${accounts()}/oauth/v2/auth?${qs}`;
}

/** Accepts the bare code or the whole address-bar URL Zoho redirected to. */
function readCode(arg: string) {
  if (!arg.startsWith("http")) return arg;
  let u = new URL(arg);
  // With `npm run dev` running, the app's login redirect wraps Zoho's URL: /login?callbackUrl=<...?code=...>
  const inner = u.searchParams.get("callbackUrl");
  if (!u.searchParams.get("code") && inner) u = new URL(inner, u);
  if (u.searchParams.get("error")) throw new Error(`Zoho returned: ${u.searchParams.get("error")}`);
  const server = u.searchParams.get("accounts-server");
  if (server && server !== accounts()) {
    console.log(`! Your Zoho account is on ${server}. Set ZOHO_ACCOUNTS_URL="${server}" in ${ENV_FILE} and redo the link.`);
  }
  const code = u.searchParams.get("code");
  if (!code) throw new Error("No ?code= in that URL. Copy the full address after you click Accept.");
  return code;
}

async function exchange(code: string) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: need("ZOHO_CLIENT_ID"),
    client_secret: need("ZOHO_CLIENT_SECRET"),
    code,
  });
  // Server-based clients must send the same redirect URI used for consent; Self Client codes don't use one.
  if (process.env.ZOHO_REDIRECT_URI) body.set("redirect_uri", process.env.ZOHO_REDIRECT_URI);
  const r = (await (await fetch(`${accounts()}/oauth/v2/token`, { method: "POST", body })).json()) as {
    refresh_token?: string; api_domain?: string; scope?: string; error?: string;
  };
  if (!r.refresh_token) {
    const hint: Record<string, string> = {
      invalid_code: "The code expired or was already used. Generate a new one (it lasts the minutes you picked) and run again right away.",
      invalid_client: "Client ID or secret is wrong, or the client was made in another Zoho region than ZOHO_ACCOUNTS_URL.",
    };
    throw new Error(`Zoho refused the code: ${r.error ?? "no refresh token returned"}. ${hint[r.error ?? ""] ?? ""}`);
  }
  saveEnv("ZOHO_REFRESH_TOKEN", r.refresh_token);
  console.log(`✓ Refresh token saved to ${ENV_FILE}. Scope: ${r.scope ?? "?"}`);
  if (r.api_domain && !api().startsWith(r.api_domain)) {
    console.log(`! Your Zoho account is on ${r.api_domain}. Set ZOHO_API_URL="${r.api_domain}/books/v3" and the matching ZOHO_ACCOUNTS_URL.`);
  }
}

async function check() {
  if (!process.env.ZOHO_REFRESH_TOKEN) throw new Error("No refresh token yet. Run: npm run zoho:connect -- <code>");
  const body = new URLSearchParams({
    refresh_token: need("ZOHO_REFRESH_TOKEN"),
    client_id: need("ZOHO_CLIENT_ID"),
    client_secret: need("ZOHO_CLIENT_SECRET"),
    grant_type: "refresh_token",
  });
  const t = (await (await fetch(`${accounts()}/oauth/v2/token`, { method: "POST", body })).json()) as {
    access_token?: string; error?: string;
  };
  if (!t.access_token) throw new Error(`Token refresh failed: ${t.error}`);
  console.log("✓ Token refresh works");

  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const start = `${ym}-01`;
  const end = `${ym}-${String(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()).padStart(2, "0")}`;
  const field = process.env.ZOHO_CHANNEL_FIELD || "cf_channel";

  let total = 0, b2b = 0, b2bSp = 0;
  for (let page = 1; ; page++) {
    const qs = new URLSearchParams({
      organization_id: need("ZOHO_ORGANIZATION_ID"), date_start: start, date_end: end, per_page: "200", page: String(page),
    });
    const r = (await (await fetch(`${api()}/invoices?${qs}`, {
      headers: { Authorization: `Zoho-oauthtoken ${t.access_token}` },
    })).json()) as { code: number; message: string; invoices?: Record<string, unknown>[]; page_context?: { has_more_page?: boolean } };
    if (r.code !== 0) throw new Error(`Invoice list failed (${r.code}): ${r.message}. Check the scope and your Books role.`);
    for (const inv of r.invoices ?? []) {
      total++;
      if (String(inv[field] ?? "").trim().toUpperCase() === "B2B") b2b++;
      if (String(inv.salesperson_name ?? "").trim().toUpperCase().startsWith("B2B |")) b2bSp++;
    }
    if (!r.page_context?.has_more_page) break;
  }
  console.log(`✓ Invoices ${start} → ${end}: ${total} in Zoho, ${b2b} with CHANNEL = B2B, ${b2bSp} with a "B2B |" salesperson`);
  if (total && !b2b) {
    console.log(`  (No ${field} field on these invoices, so Sync keeps invoices by the "B2B |" salesperson: ${b2bSp} this month.)`);
  }
  console.log("Connection ready. Next: npm run sync -- YYYY-MM, or Sync Zoho on the admin Overview.");
}

async function main() {
  const arg = process.argv[2]?.trim();
  if (!arg) throw new Error('Usage: npm run zoho:connect -- --url | "<redirected URL or code>" | --check');
  if (arg === "--url") {
    console.log("Open this link while signed in to Zoho, click Accept, then copy the full address bar URL:\n");
    console.log(consentUrl());
    console.log('\nThen run within 2 minutes:  npm run zoho:connect -- "<that URL>"');
    return;
  }
  if (arg !== "--check") await exchange(readCode(arg));
  await check();
}

main().catch((e) => {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
