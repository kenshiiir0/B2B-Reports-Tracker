import type { Role } from "@/db/schema";

/**
 * Access points: every page or action a person can be given. Each role has default pages; the super admin
 * can switch single pages on (grants) or off (denies) per account on Manage Accounts.
 * Super admins always have everything, so no one can lock the last manager out.
 * Pages marked repOnly show the person's own numbers, so they only apply to accounts that count as a sales rep
 * (users.is_rep: every B2B "rep", plus any admin who also sells; they get the rep pages by default too).
 * Hospital rep = role "rep" with is_rep off: not on any B2B tracker, and only the Hospital Division page by default.
 */
export const PAGES = [
  { key: "admin.overview", label: "Overview (whole team, TST blocks)", group: "Team", href: "/admin" },
  { key: "admin.team", label: "Team (one employee's performance)", group: "Team", href: "/admin/team" },
  { key: "team.values", label: "Team Revenue", group: "Team", href: "/team/values" },
  { key: "team.tlb", label: "Team TLB & New Brands", group: "Team", href: "/team/tlb" },
  { key: "team.billing", label: "Team Billing Efficiency", group: "Team", href: "/team/billing" },
  { key: "team.calls", label: "Team Effective Calls", group: "Team", href: "/team/calls" },
  { key: "admin.invoices", label: "Invoices (all reps)", group: "Records", href: "/admin/invoices" },
  { key: "admin.calls", label: "Call Feed (all reps)", group: "Records", href: "/admin/calls" },
  { key: "hospital.view", label: "Hospital Division (HOS and TeleSales statistics)", group: "Hospital", href: "/hospital" },
  { key: "targets.view", label: "Targets: view", group: "Setup", href: "/targets" },
  { key: "targets.edit", label: "Targets: change", group: "Setup", href: "/targets" },
  { key: "admin.settings", label: "Settings (Zoho aliases, users, sync history)", group: "Setup", href: "/admin/settings" },
  { key: "zoho.sync", label: "Run Zoho sync", group: "Actions" },
  { key: "export.tst", label: "Export TST to Excel", group: "Actions" },
  { key: "me.overview", label: "My Overview", group: "Own pages", href: "/me", repOnly: true },
  { key: "me.values", label: "My Revenue (and CMT entry)", group: "Own pages", href: "/me/values", repOnly: true },
  { key: "me.tlb", label: "My TLB & New Brands", group: "Own pages", href: "/me/tlb", repOnly: true },
  { key: "me.billing", label: "My Billing Efficiency", group: "Own pages", href: "/me/billing", repOnly: true },
  { key: "me.calls", label: "My Effective Calls (and log a call)", group: "Own pages", href: "/calls", repOnly: true },
  { key: "me.invoices", label: "My Invoices (Zoho)", group: "Own pages", href: "/me/invoices", repOnly: true },
] as const satisfies readonly { key: string; label: string; group: string; href?: string; repOnly?: boolean }[];

export type PageKey = (typeof PAGES)[number]["key"];
export type PageDef = (typeof PAGES)[number];

const ALL_KEYS = PAGES.map((p) => p.key) as PageKey[];
const KEY_SET = new Set<string>(ALL_KEYS);
export const isPageKey = (k: string): k is PageKey => KEY_SET.has(k);

export const ROLE_DEFAULTS: Record<Role, readonly PageKey[]> = {
  rep: ["me.overview", "me.values", "me.tlb", "me.billing", "me.calls", "me.invoices"],
  admin: [
    "admin.overview", "admin.team", "team.values", "team.tlb", "team.billing", "team.calls",
    "admin.invoices", "admin.calls", "targets.view", "admin.settings", "zoho.sync", "export.tst",
  ],
  hr: [], // unused role
  superadmin: PAGES.filter((p) => !("repOnly" in p && p.repOnly)).map((p) => p.key), // own-numbers pages are for reps only
};

export const ROLE_TONE = { superadmin: "amber", admin: "teal", rep: "slate", hr: "slate" } as const satisfies Record<Role, string>;
export const ROLE_LABEL: Record<Role, string> = { superadmin: "Super admin", admin: "Admin", rep: "Sales rep", hr: "HR (unused)" };

export const isHospitalRep = (role: Role, isRep: boolean) => role === "rep" && !isRep;
export const roleLabel = (role: Role, isRep: boolean) => (isHospitalRep(role, isRep) ? "Hospital rep" : ROLE_LABEL[role]);

/** The pages that can be switched on for an account of this role (own-number pages only if it counts as a rep). */
export const pagesFor = (role: Role, isRep = role === "rep"): PageDef[] =>
  PAGES.filter((p) => isRep || !("repOnly" in p && p.repOnly));

/** Default pages: the role's, plus the rep's own pages for an admin who also sells. */
export const defaultsFor = (role: Role, isRep = role === "rep"): readonly PageKey[] =>
  isHospitalRep(role, isRep) ? ["hospital.view"]
    : isRep && role !== "rep" ? [...ROLE_DEFAULTS[role], ...ROLE_DEFAULTS.rep] : ROLE_DEFAULTS[role];

/** What an account can open: defaults + grants - denies (super admins: everything). */
export function effectiveAccess(role: Role, grants: readonly string[] = [], denies: readonly string[] = [], isRep = role === "rep"): Set<PageKey> {
  if (role === "superadmin") return new Set(defaultsFor(role, isRep));
  const allowed = new Set<string>(pagesFor(role, isRep).map((p) => p.key));
  const out = new Set<PageKey>();
  for (const k of [...defaultsFor(role, isRep), ...grants]) if (allowed.has(k) && !denies.includes(k)) out.add(k as PageKey);
  return out;
}

/** Turn the ticked boxes into the smallest grants/denies for this role, so a later role change keeps working. */
export function diffFromDefaults(role: Role, ticked: readonly string[], isRep = role === "rep") {
  const defaults = new Set<string>(defaultsFor(role, isRep));
  const valid = pagesFor(role, isRep).map((p) => p.key as string);
  const on = new Set(ticked.filter((k) => valid.includes(k)));
  return {
    grants: valid.filter((k) => on.has(k) && !defaults.has(k)),
    denies: valid.filter((k) => !on.has(k) && defaults.has(k)),
  };
}

/** First page this account may open, or "/" (which then says no pages are switched on). */
export function homePath(access: Set<PageKey>): string {
  if (access.has("admin.overview")) return "/admin";
  if (access.has("me.overview")) return "/me";
  const first = PAGES.find((p) => "href" in p && access.has(p.key));
  return first && "href" in first ? first.href : "/";
}
