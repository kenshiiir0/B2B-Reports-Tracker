"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTO_SYNC_LABEL, autoSyncDue, lastAutoSlot } from "@/lib/auto-sync";
import { Button } from "./ui";

type Result = { upserted: number; unchanged: number; skipped: number; removed: number; fetched: number; unmapped: string[] };

// The auto-sync slot this browser tab already tried. Kept outside the component so going back to the
// Overview (which mounts the button again, sometimes from an older copy of the page) can't start another.
let attemptedSlot = 0;

/**
 * Manual sync form + catch-up auto-sync. Auto-sync only happens for the 12:00 nn / 4:00 pm slots
 * (lib/auto-sync.ts): when the page opens after a slot and nothing synced since it. Otherwise manual.
 */
export function SyncButton({ lastSynced, lastSyncedAt, defaultStart, defaultEnd, autoEnabled }: {
  lastSynced: string | null; lastSyncedAt: string | null; defaultStart: string; defaultEnd: string;
  autoEnabled: boolean;
}) {
  const router = useRouter();
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(defaultEnd);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ran = useRef(false);

  async function run(auto = false) {
    setBusy(true);
    setMsg(auto ? { ok: true, text: `Auto-syncing: scheduled sync (${AUTO_SYNC_LABEL}) hasn't run yet…` } : null);
    try {
      const res = await fetch("/api/zoho/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(auto ? { auto: true } : { start, end }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Sync failed");
      if (j.skipped) return setMsg(null);
      const r = j as Result;
      setMsg({
        ok: true,
        text: `Fetched ${r.fetched} · updated ${r.upserted} · unchanged ${r.unchanged} · skipped ${r.skipped} · removed ${r.removed}` +
          (r.unmapped.length ? ` · Unmapped sales person: ${r.unmapped.join(", ")}` : ""),
      });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Sync failed" });
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const slot = lastAutoSlot()?.getTime() ?? 0;
    if (autoEnabled && !ran.current && slot !== attemptedSlot && autoSyncDue(lastSyncedAt ? new Date(lastSyncedAt) : null)) {
      ran.current = true;
      attemptedSlot = slot;
      void run(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnabled]);

  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const field = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
  return (
    <div ref={box} className="relative flex flex-col items-end gap-1">
      <div className="inline-flex rounded-md shadow-sm">
        <button
          type="button"
          onClick={() => run()}
          disabled={busy}
          title={`Sync ${start} → ${end}`}
          className="inline-flex items-center gap-2 rounded-l-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className={`size-4 ${busy ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {busy ? "Syncing…" : "Sync Zoho"}
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Choose dates to sync"
          aria-expanded={open}
          className="rounded-r-md border border-l-0 border-slate-300 bg-white px-2 text-slate-500 hover:bg-slate-50"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden="true"><path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
        </button>
      </div>
      <p className="text-xs text-slate-500">Last synced {lastSynced ?? "never"}</p>

      {open && (
        <div className="absolute top-full right-0 z-30 mt-1 w-80 space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-left shadow-lg">
          <p className="text-sm font-semibold text-slate-800">Sync Zoho Books</p>
          <div className="flex items-center gap-2">
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${field} min-w-0 flex-1`} />
            <span className="text-slate-400">→</span>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={`${field} min-w-0 flex-1`} />
          </div>
          <Button onClick={() => { setOpen(false); void run(); }} disabled={busy} className="w-full justify-center">
            {busy ? "Syncing…" : "Sync these dates"}
          </Button>
          <p className="text-xs leading-relaxed text-slate-500">
            Auto-sync runs at {AUTO_SYNC_LABEL} (Manila). B2B invoices are synced in full; other departments only as
            date, channel and amount, for the company ranking. Void/Draft excluded.
          </p>
        </div>
      )}

      {msg && (
        <p className={`max-w-md text-right text-xs ${msg.ok ? "text-slate-600" : "text-red-600"}`}>{msg.text}</p>
      )}
    </div>
  );
}
