"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm";
import { AUTO_SYNC_LABEL, autoSyncDue, lastAutoSlot } from "@/lib/auto-sync";

type Result = {
  upserted: number; unchanged: number; skipped: number; removed: number; fetched: number; unmapped: string[];
  incremental?: boolean; company?: { updated: number; pending: number };
};

/** What the bottom-right panel shows. */
type Status =
  | { state: "running"; pct: number; label: string; auto: boolean; history?: boolean }
  | { state: "done"; text: string; warn?: string; history?: boolean }
  | { state: "error"; text: string };

// The auto-sync slot this browser tab already tried. Kept outside the component so going back to the
// Overview (which mounts the button again, sometimes from an older copy of the page) can't start another.
let attemptedSlot = 0;

/**
 * One-click sync (last month + this month, see syncWindow) + catch-up auto-sync. Auto-sync only happens for the 12:00 nn / 4:00 pm slots
 * (lib/auto-sync.ts): when the page opens after a slot and nothing synced since it. Otherwise manual.
 */
export function SyncButton({ lastSynced, lastSyncedAt, autoEnabled }: {
  lastSynced: string | null; lastSyncedAt: string | null; autoEnabled: boolean;
}) {
  const router = useRouter();
  const { confirm } = useConfirm();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const ran = useRef(false);
  // The finished panel closes itself after a few seconds; errors stay until closed.
  useEffect(() => {
    if (status?.state !== "done") return;
    const t = setTimeout(() => setStatus(null), 8000);
    return () => clearTimeout(t);
  }, [status]);

  // A history back-fill (npm run backfill) runs outside the browser: follow its saved progress.
  const busyRef = useRef(false);
  busyRef.current = busy;
  useEffect(() => {
    let stop = false;
    let seen: number | null = null;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch("/api/zoho/sync/status", { cache: "no-store" });
        const { backfill: b } = res.ok ? await res.json() : { backfill: null };
        if (stop) return;
        if (b && !busyRef.current) {
          if (b.status === "running") {
            seen = b.id;
            setStatus({ state: "running", pct: b.pct, label: b.label, auto: false, history: true });
          } else if (seen === b.id) {
            // Only report the finish to someone who watched it run.
            seen = null;
            setStatus(b.status === "success" ? { state: "done", text: b.label, history: true } : { state: "error", text: b.label });
            router.refresh();
          }
        }
        timer = setTimeout(poll, b?.status === "running" ? 4000 : 60_000);
      } catch {
        if (!stop) timer = setTimeout(poll, 60_000);
      }
    }
    void poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [router]);

  async function run(auto = false) {
    setBusy(true);
    setStatus({ state: "running", pct: 0, label: "Connecting to Zoho Books…", auto });
    try {
      const res = await fetch("/api/zoho/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(auto ? { auto: true } : {}),
      });
      // Errors before the sync starts, and "not due" auto-syncs, come back as plain JSON.
      if (!res.headers.get("content-type")?.includes("ndjson")) {
        const j = await res.json();
        if (!res.ok) throw new Error(j.error ?? "Sync failed");
        return setStatus(null);
      }
      // The sync itself streams one JSON object per line: progress …, then done or error.
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let final: (Result & { type: "done" }) | null = null;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const m = JSON.parse(line);
          if (m.type === "progress") setStatus({ state: "running", pct: m.pct, label: m.label, auto });
          else if (m.type === "error") throw new Error(m.error);
          else if (m.type === "done") final = m;
        }
      }
      if (!final) throw new Error("The sync stopped before it finished. Try again.");
      const changed = final.upserted + final.removed + (final.company?.updated ?? 0);
      setStatus({
        state: "done",
        text: changed
          ? `${final.upserted} B2B invoice(s) updated, ${final.removed} removed, ${final.company?.updated ?? 0} for the company ranking.`
          : "No changes since the last sync.",
        warn: [
          final.unmapped.length ? `Sales person not linked to a rep: ${final.unmapped.join(", ")}.` : "",
          final.company?.pending ? `${final.company.pending} other-department invoice(s) will finish on the next sync.` : "",
        ].filter(Boolean).join(" ") || undefined,
      });
      router.refresh();
    } catch (e) {
      setStatus({ state: "error", text: e instanceof Error ? e.message : "Sync failed" });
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

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={async () => {
          const ok = await confirm({
            title: "Sync with Zoho Books now?",
            message: "Last month and this month are read from Zoho Books, and every tracker updates with what changed. It uses part of the company's daily Zoho limit and can take up to a minute.",
            confirmLabel: "Yes, sync now",
          });
          if (ok) void run();
        }}
        disabled={busy}
        title={`Syncs last month and this month from Zoho Books. Auto-sync runs at ${AUTO_SYNC_LABEL} (Manila). B2B invoices in full; other departments only as date, channel and amount, for the company ranking. Void/Draft excluded.`}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-soft disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className={`size-4 ${busy ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {busy ? "Syncing…" : "Sync Zoho"}
      </button>
      <p className="text-xs text-slate-500">Last synced {lastSynced ?? "never"}</p>
      {status && <SyncPanel status={status} onClose={() => setStatus(null)} />}
    </div>
  );
}

/** Bottom-right panel: progress bar while syncing, then "up to date" or the error. */
function SyncPanel({ status, onClose }: { status: Status; onClose: () => void }) {
  const tone = status.state === "error" ? "border-red-200" : status.state === "done" ? "border-green-200" : "border-slate-200";
  return (
    <div role="status" aria-live="polite" className={`fixed right-4 bottom-4 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-xl border ${tone} bg-white p-4 text-left shadow-xl`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">
          {status.state === "running" && (status.history ? "Loading history from Zoho Books" : status.auto ? "Scheduled sync with Zoho Books" : "Syncing with Zoho Books")}
          {status.state === "done" && <span className="text-green-700">✓ {status.history ? "History loaded from Zoho Books" : "Up to date with Zoho Books"}</span>}
          {status.state === "error" && <span className="text-red-700">Sync failed</span>}
        </p>
        {status.state !== "running" && (
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 text-lg leading-none text-slate-400 hover:text-slate-700">×</button>
        )}
      </div>
      {status.state === "running" ? (
        <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={status.pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${Math.max(3, status.pct)}%` }} />
          </div>
          <div className="mt-2 flex justify-between gap-2 text-xs text-slate-500">
            <span className="truncate">{status.label}</span>
            <span className="font-medium tabular-nums text-slate-700">{status.pct}%</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {status.history ? "Past months fill in as each one finishes. This page can be closed; the load keeps going." : "Numbers on this page may not match Zoho until this finishes."}
          </p>
        </>
      ) : (
        <>
          <p className={`mt-1 text-sm ${status.state === "error" ? "text-red-600" : "text-slate-600"}`}>{status.text}</p>
          {status.state === "done" && status.warn && <p className="mt-1 text-xs text-amber-700">{status.warn}</p>}
        </>
      )}
    </div>
  );
}
