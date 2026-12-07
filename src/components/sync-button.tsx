"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "./ui";

type Result = { upserted: number; unchanged: number; skipped: number; removed: number; fetched: number; unmapped: string[] };

// When this browser tab last started an auto-sync. Kept outside the component so going back to the
// Overview (which mounts the button again, sometimes from an older copy of the page) can't start another.
let lastAutoAttempt = 0;

/**
 * Manual sync form + auto-sync. Auto-sync runs only if the last successful sync (lastSyncedAt, ISO)
 * is really older than autoAfterMinutes, checked here in the browser at the moment the page opens.
 */
export function SyncButton({ lastSynced, lastSyncedAt, defaultStart, defaultEnd, autoEnabled, autoAfterMinutes }: {
  lastSynced: string | null; lastSyncedAt: string | null; defaultStart: string; defaultEnd: string;
  autoEnabled: boolean; autoAfterMinutes: number;
}) {
  const router = useRouter();
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(defaultEnd);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ran = useRef(false);

  async function run(auto = false) {
    setBusy(true);
    setMsg(auto ? { ok: true, text: `Auto-syncing: the last sync was more than ${autoAfterMinutes} minutes ago…` } : null);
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
    const due = (t: number) => Date.now() - t > autoAfterMinutes * 60_000;
    const lastOk = lastSyncedAt ? new Date(lastSyncedAt).getTime() : 0;
    if (autoEnabled && !ran.current && due(lastOk) && due(lastAutoAttempt)) {
      ran.current = true;
      lastAutoAttempt = Date.now();
      void run(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnabled]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-40" />
        <span className="text-slate-400">→</span>
        <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-40" />
        <Button onClick={() => run()} disabled={busy}>{busy ? "Syncing…" : "Sync Zoho Books"}</Button>
      </div>
      <p className="text-xs text-slate-500">Last synced: {lastSynced ?? "never"}</p>
      {msg && <p className={`text-sm ${msg.ok ? "text-slate-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
