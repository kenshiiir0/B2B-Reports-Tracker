# B2B Sales Tracker (prototype)

Next.js 16 + Neon Postgres + Drizzle + Auth.js. It replaces the B2B SALES TRACKER Excel file and the Sales Google Form.

## Run it locally

1. Create a free Neon project and copy the **pooled** connection string.
2. Fill in `.env.local`. It was copied from `.env.example`:
   - `DATABASE_URL`: the Neon string
   - `AUTH_SECRET`: run `npx auth secret`
   - `ZOHO_*`: the Zoho Books API client. Set it up once with `npm run zoho:connect -- --url` (see `scripts/zoho-connect.ts`).
3. Create the tables and load the data:
   ```bash
   npm run db:push                  # creates all tables in Neon
   npm run db:seed                  # team accounts + Zoho aliases
   npm run sync -- 2026-11 2026-12  # invoices from Zoho Books
   npm run import:tracker -- --apply  # targets, weekly CMT and Google Form calls from the Excel files
   npm run dev                      # http://localhost:3000
   ```
4. Sign in with an email from `scripts/people.local.json` and the `SEED_PASSWORD` from `.env.local`.
   - The real team list (names, work emails, Zoho tags) is kept **only on your computer** in `scripts/people.local.json`. Git ignores it, the same as `.env.local`.
   - On a new computer, copy `scripts/people.example.json` to `scripts/people.local.json` and fill it in. If the file is missing, the seed uses placeholder accounts.
   - `npm run db:seed -- --reset-passwords` sets every account's password to `SEED_PASSWORD`.

There is no demo data: invoices come from Zoho, and targets, CMT and calls from the team's tracker and Google Form files (`scripts/import-tracker.ts`; run it without `--apply` first to see what it would change).

## Where things live

| What | File |
|---|---|
| Business rules: statuses, channel, packaging, New Brands, stretch factor | `src/lib/config.ts` |
| Team accounts and Zoho sales-person tags (not in git) | `scripts/people.local.json` |
| Week buckets (W1 = days 1–7, W2 = 8–14, W3 = 15–21, W4 = 22–end) | `src/lib/period.ts` |
| Tracker calculations: Values, TLB, Billing Eff., Calls, New Brands | `src/lib/metrics.ts` |
| Zoho API client / sync engine | `src/lib/zoho.ts`, `src/lib/sync.ts` |
| Sync endpoint (admin only) | `src/app/api/zoho/sync/route.ts` |
| DB schema | `src/db/schema.ts` |
| Sign-in gate (signed in, temp password changed) | `src/auth.ts` (`authorized`) + `src/proxy.ts` |
| Access points (pages per role, per-account grants/denies) | `src/lib/access.ts` |
| Page/action access checks (read from the DB, cached) | `requirePage()` / `requireSuperadmin()` in every page and server action (`src/lib/rbac.ts`) |
| Server actions (log call, CMT, targets, aliases) | `src/app/actions.ts` |

## Pages

Each role has default pages (`ROLE_DEFAULTS` in `src/lib/access.ts`). The super admin can switch single pages on or off per account on **Manage Accounts**; changes apply on the next click.

| Role | Default pages |
|---|---|
| Rep | `/me` overview and trackers (own numbers only, CMT input), `/calls` + `/calls/new`, `/me/invoices` |
| Admin | `/admin` overview (TST, Sync, Export), `/team/*`, `/admin/reps/[id]`, `/admin/invoices`, `/admin/calls`, `/admin/settings` (aliases, activate/deactivate users, sync history), `/targets` read-only |
| Super admin | Everything, plus `/admin/accounts` (create accounts, roles, page access, temporary passwords, unlock, switch off) |

Targets can be changed only by accounts given the **Targets: change** access point.
First super admin: `npx tsx scripts/create-superadmin.ts --email <email> --name "<Full Name>"` (temporary password goes to the git-ignored `scripts/passwords.local.json`).

## Zoho sync

- Admins press **Sync Zoho Books** and pick a date range (default: the current month). The admin dashboard also auto-syncs on load if the last sync is more than 30 minutes old.
- The sync is incremental. An invoice is fetched again only when its `last_modified_time` has changed.
- Invoices that become Void or Draft, or move to a non-B2B channel, are deleted on the next sync.
- An unknown `B2B | …` sales person is still stored. Its invoice gets no rep and is listed under **Settings** and **Invoices → Unmapped**. Adding an alias re-assigns those invoices.
- Zoho allows about 100 requests per minute, and Vercel Hobby stops a function after 60 seconds. For the first backfill, run it locally:
  `npm run sync -- 2026-09 2026-11`

Zoho setup: go to api-console.zoho.com → Self Client. Use scope `ZohoBooks.invoices.READ,ZohoBooks.contacts.READ` and exchange the grant code for a refresh token. Set `ZOHO_CHANNEL_FIELD` to the API name of the CHANNEL custom field, which you can see in Zoho Books → Settings → Invoices → Custom fields.

## Decisions to review (marked for later edits)

- **Extra tables:** `user_aliases` (Zoho name → rep), `commitments` (weekly CMT) and `app_settings` (the call-exclusion toggle).
- **TLB** = distinct products per invoice, summed (`metrics.ts`, one query to change).
- **Billing Efficiency for the month** = unique customers across the month. It is not the sum of the weekly counts.
- **Values** = sum of line `item_total`, which is pre-VAT, after excluding packaging and zero lines.
- **Brand** = matched from the item name against `NEW_BRANDS`.
- **Targets** are stored per month. A quarterly target is the sum of its three months.
- **Historical targets** from the Excel file are not imported yet. The file isn't in this folder.
- **shadcn/ui:** the light component versions in `src/components/ui.tsx` can be replaced with real shadcn components later.
