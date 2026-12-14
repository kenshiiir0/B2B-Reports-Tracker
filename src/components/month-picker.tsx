"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { nowInManila } from "@/lib/period";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const shift = (y: number, m: number, by: number) => {
  const i = y * 12 + (m - 1) + by;
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
};

/** Month switcher: ‹ › step one month; the button opens a year/month grid where one click opens that month. */
export function MonthPicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const [year, month] = value.split("-").map(Number);
  const [viewYear, setViewYear] = useState(year);
  const { year: thisY, month: thisM } = nowInManila();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !box.current?.contains(document.activeElement)) return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (y: number, m: number) => {
    setOpen(false);
    if (y === year && m === month) return;
    const q = new URLSearchParams(params);
    q.set("ym", ym(y, m));
    q.delete("p"); // back to page 1 of any list
    q.delete("from"); // the call list's date filter belongs to the old month
    q.delete("to");
    startTransition(() => router.push(`${pathname}?${q}`));
  };

  const prev = shift(year, month, -1);
  const next = shift(year, month, 1);
  const arrow = "flex h-10 w-9 items-center justify-center rounded-lg text-lg text-slate-600 hover:bg-brand-soft focus-visible:outline-offset-[-2px] disabled:opacity-40";

  return (
    <div ref={box} className="relative">
      <div className={`flex items-center rounded-lg border border-line bg-white text-sm ${pending ? "opacity-60" : ""}`}>
        <button type="button" className={arrow} onClick={() => go(prev.y, prev.m)} aria-label="Previous month" title={`${LONG[prev.m - 1]} ${prev.y}`}>‹</button>
        <button
          type="button"
          ref={trigger}
          onClick={() => { setViewYear(year); setOpen((o) => !o); }}
          className="flex h-10 min-w-36 items-center justify-center gap-2 border-x border-line px-3 font-semibold text-ink hover:bg-brand-soft"
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4 text-slate-400" fill="currentColor" aria-hidden>
            <path d="M6 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm10 6H4v8h12V8Z" />
          </svg>
          {pending ? "Loading…" : `${LONG[month - 1]} ${year}`}
        </button>
        <button type="button" className={arrow} onClick={() => go(next.y, next.m)} aria-label="Next month" title={`${LONG[next.m - 1]} ${next.y}`}>›</button>
      </div>

      {open && (
        <div role="dialog" aria-label="Choose reporting month" className="fixed inset-x-4 top-32 z-40 mt-2 rounded-xl border border-line bg-white p-3 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:w-60">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => setViewYear((y) => y - 1)} className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Previous year">‹</button>
            <span className="text-sm font-semibold text-slate-800">{viewYear}</span>
            <button type="button" onClick={() => setViewYear((y) => y + 1)} className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Next year">›</button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((label, i) => {
              const m = i + 1;
              const selected = viewYear === year && m === month;
              const current = viewYear === thisY && m === thisM;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => { go(viewYear, m); trigger.current?.focus(); }}
                  aria-pressed={selected}
                  className={[
                    "rounded-md py-2 text-sm transition-colors",
                    selected ? "bg-brand font-semibold text-white" : "text-slate-700 hover:bg-slate-100",
                    current && !selected ? "font-semibold text-brand ring-1 ring-brand/40" : "",
                  ].join(" ")}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="mt-2 border-t border-slate-100 pt-2 text-right">
            <button type="button" onClick={() => go(thisY, thisM)} className="rounded-md px-2 py-1 text-xs font-medium text-brand hover:bg-slate-100">
              This month
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
