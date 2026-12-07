import Link from "next/link";

export const PAGE_SIZE = 50;

/** Reads ?p=2 (1-based). */
export function parsePage(p?: string | string[]) {
  const n = Number(Array.isArray(p) ? p[0] : p);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** "Showing 51–100 of 205" with Previous / Next links. Keeps the other query params (?ym, ?rep). */
export function Pager({ page, total, path, query }: {
  page: number; total: number; path: string; query: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v && k !== "p") q.set(k, v);
    if (p > 1) q.set("p", String(p));
    const s = q.toString();
    return s ? `${path}?${s}` : path;
  };
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const btn = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50";
  return (
    <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
      <span>Showing {from}–{to} of {total}</span>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={btn}>← Previous</Link> : <span className={`${btn} opacity-40`}>← Previous</span>}
        <span>Page {page} of {pages}</span>
        {page < pages ? <Link href={href(page + 1)} className={btn}>Next →</Link> : <span className={`${btn} opacity-40`}>Next →</span>}
      </div>
    </div>
  );
}
