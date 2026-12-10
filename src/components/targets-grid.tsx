"use client";

import { useConfirm } from "@/components/confirm";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

/**
 * Spreadsheet-style Monthly targets table (lives inside the Targets page's ConfirmForm).
 * Field names stay `<col>_<userId>` so saveTargets reads them as before; the server strips the thousands
 * separators shown here. Inputs are uncontrolled, so the confirm modal can compare value vs defaultValue.
 */

export type TargetRow = { id: number; shortName: string; values: Record<string, number> };
export type GridCol = { key: string; label: string; money: boolean; group: "core" | "product"; width: string };
type Col = GridCol;

const parse = (s: string) => Number(s.replace(/[₱,\s]/g, ""));
const fmt = (n: number) => n.toLocaleString("en-PH", { maximumFractionDigits: 2 });
const show = (n: number) => (n ? fmt(n) : "");

const GREEN = "#61A644";

/**
 * `columns` replaces the default target columns (used by the Commitments grid); `groupLabel` names the single header group
 * and `noun` ("targets" / "commitments") is used in the buttons and messages.
 */
export function TargetsGrid({ rows, brands = [], canEdit, columns, groupLabel = "Core KPIs", noun = "targets" }: {
  rows: TargetRow[]; brands?: readonly string[]; canEdit: boolean; columns?: Col[]; groupLabel?: string; noun?: string;
}) {
  const cols: Col[] = columns ?? [
    { key: "values", label: "Values (₱)", money: true, group: "core", width: "min-w-[9.5rem]" },
    { key: "tlb", label: "TLB", money: false, group: "core", width: "min-w-[5rem]" },
    { key: "billing", label: "Billing Eff.", money: false, group: "core", width: "min-w-[5.5rem]" },
    { key: "calls", label: "Calls", money: false, group: "core", width: "min-w-[5.5rem]" },
    ...brands.map((b) => ({ key: `nb_${b}`, label: `${b} (₱)`, money: true, group: "product" as const, width: "min-w-[7.5rem]" })),
  ];
  const core = cols.filter((c) => c.group === "core").length;

  const tableRef = useRef<HTMLTableElement>(null);
  const [sums, setSums] = useState<Record<string, number>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState(0);
  /** Undo history: one entry per cell edit (the value the cell had before it). */
  const [history, setHistory] = useState<{ name: string; label: string; before: string }[]>([]);
  const focusValue = useRef(new Map<string, string>());
  const { confirm, notify } = useConfirm();
  const cell = (name: string) => tableRef.current?.querySelector<HTMLInputElement>(`input[name="${CSS.escape(name)}"]`);

  /** Totals, the unsaved count and the zero / changed marks, all read from the cells themselves. */
  const recompute = useCallback(() => {
    const s: Record<string, number> = {};
    const c: Record<string, number> = {};
    let d = 0;
    tableRef.current?.querySelectorAll<HTMLInputElement>("input[data-col]").forEach((el) => {
      const col = el.dataset.col!;
      const v = parse(el.value);
      const n = Number.isFinite(v) ? v : 0;
      s[col] = (s[col] ?? 0) + n;
      if (n > 0) c[col] = (c[col] ?? 0) + 1;
      const was = parse(el.defaultValue) || 0;
      const changed = n !== was;
      if (changed) d++;
      el.dataset.zero = String(n === 0);
      el.dataset.changed = String(changed);
    });
    setSums(s); setCounts(c); setDirty(d);
  }, []);

  useEffect(() => {
    recompute();
    // after a save, React resets the form to the (new) loaded values
    const form = tableRef.current?.closest("form");
    const onReset = () => setTimeout(() => { setHistory([]); recompute(); }, 0);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [recompute, rows]);

  // warn before leaving the page with unsaved targets
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  /** Undo the last cell edit (any cell, newest first). */
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    const el = cell(last.name);
    if (el) {
      el.value = last.before;
      el.focus({ preventScroll: false });
      el.select();
    }
    setHistory((h) => h.slice(0, -1));
    recompute();
  }

  /** Put every cell back to the saved targets (asks first). */
  async function clearEdits() {
    const ok = await confirm({
      title: "Clear all your edits?",
      message: `${dirty} changed ${dirty === 1 ? "cell goes" : "cells go"} back to the saved ${noun}. Nothing is saved or deleted.`,
      confirmLabel: "Yes, clear edits", tone: "danger",
    });
    if (!ok) return;
    tableRef.current?.querySelectorAll<HTMLInputElement>("input[data-col]").forEach((el) => { el.value = el.defaultValue; });
    setHistory([]);
    recompute();
    notify(`Edits cleared. The table shows the saved ${noun} again.`);
  }

  /** Enter = next rep in the same column, Shift+Enter = previous rep. Tab moves right (browser default). */
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault(); // never submit the form from a cell
    const { col, row } = e.currentTarget.dataset;
    const next = Number(row) + (e.shiftKey ? -1 : 1);
    const target = tableRef.current?.querySelector<HTMLInputElement>(`input[data-col="${col}"][data-row="${next}"]`);
    if (target) { target.focus(); target.select(); }
    else e.currentTarget.blur();
  }

  const stickyCell = "sticky left-0 z-10 bg-white shadow-[1px_0_0_0_#E2E8F0]";
  const th = "px-2 py-2 text-right text-[11px] font-semibold tracking-wide whitespace-nowrap uppercase";

  return (
    <>
      <div className="overflow-x-auto">
        <table ref={tableRef} className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th rowSpan={2} className={`${stickyCell} z-20 border-b border-[#E2E8F0] px-4 py-2 text-left text-[11px] font-semibold tracking-wide text-slate-500 uppercase`}>Rep</th>
              <th colSpan={core} className="border-b-2 border-[#1EA0DA] bg-[#1EA0DA]/[0.06] px-2 pt-2 pb-1 text-left text-[11px] font-semibold tracking-wider text-[#1EA0DA] uppercase">{groupLabel}</th>
              {cols.length > core && <th colSpan={cols.length - core} className="border-b-2 border-l border-b-[#61A644] border-l-[#E2E8F0] bg-[#61A644]/[0.06] px-2 pt-2 pb-1 text-left text-[11px] font-semibold tracking-wider text-[#4E8A35] uppercase">Product targets (New Brands)</th>}
            </tr>
            <tr>
              {cols.map((c, i) => (
                <th key={c.key} className={`${th} border-b border-[#E2E8F0] ${c.group === "core" ? "bg-[#1EA0DA]/[0.03] text-slate-600" : "bg-[#61A644]/[0.03] text-slate-600"} ${i === core ? "border-l border-l-[#E2E8F0]" : ""}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={r.id} className="group">
                <td className={`${stickyCell} border-b border-slate-100 px-4 py-1.5 font-medium text-slate-900 group-hover:bg-slate-50`}>
                  <input type="hidden" name="userId" value={r.id} />{r.shortName}
                </td>
                {cols.map((c, i) => {
                  const v = r.values[c.key] ?? 0;
                  return (
                    <td key={c.key} className={`border-b border-slate-100 px-1 py-1 group-hover:bg-slate-50 ${i === core ? "border-l border-l-[#E2E8F0]" : ""}`}>
                      <input
                        name={`${c.key}_${r.id}`} data-col={c.key} data-row={ri} data-label={`${r.shortName} · ${c.label}`}
                        defaultValue={show(v)} placeholder="0" inputMode="decimal" autoComplete="off"
                        readOnly={!canEdit} tabIndex={canEdit ? undefined : -1}
                        onFocus={canEdit ? (e) => {
                          const el = e.currentTarget;
                          focusValue.current.set(el.name, el.value);
                          el.value = el.value.replace(/,/g, ""); el.select();
                        } : undefined}
                        onBlur={canEdit ? (e) => {
                          const el = e.currentTarget;
                          const n = parse(el.value);
                          if (el.value.trim() && Number.isFinite(n)) el.value = show(n);
                          const before = focusValue.current.get(el.name) ?? el.defaultValue;
                          if ((parse(before) || 0) !== (parse(el.value) || 0) || (!Number.isFinite(n) && el.value !== before)) {
                            setHistory((h) => [...h, { name: el.name, label: el.dataset.label ?? el.name, before }]);
                          }
                          recompute();
                        } : undefined}
                        onChange={recompute}
                        onKeyDown={canEdit ? onKeyDown : undefined}
                        className={`${c.width} w-full rounded-[4px] border px-2 py-1.5 text-right tabular-nums text-slate-900 outline-none transition-colors placeholder:text-[#94A3B8] data-[zero=true]:text-[#94A3B8] ${
                          canEdit
                            ? "border-[#E2E8F0] bg-white hover:border-slate-300 focus:border-[#1EA0DA] focus:ring-2 focus:ring-[#1EA0DA]/20 data-[changed=true]:border-amber-300 data-[changed=true]:bg-amber-50"
                            : "cursor-default border-transparent bg-transparent"
                        }`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className={`${stickyCell} border-t-2 border-[#E2E8F0] bg-slate-50 px-4 py-2.5 font-semibold text-slate-900`}>Team total</td>
              {cols.map((c, i) => {
                const total = sums[c.key] ?? 0;
                const avg = c.key === "billing";
                const n = counts[c.key] ?? 0;
                const value = avg ? (n ? total / n : 0) : total;
                return (
                  <td key={c.key} title={avg ? `Average of the ${n} rep(s) with a target` : undefined}
                    className={`border-t-2 border-[#E2E8F0] bg-slate-50 px-3 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums ${value ? "text-slate-900" : "text-[#94A3B8]"} ${i === core ? "border-l border-l-[#E2E8F0]" : ""}`}>
                    {avg && <span className="mr-1 text-[10px] font-medium tracking-wide text-slate-400 uppercase">avg</span>}
                    {fmt(avg ? Math.round(value * 10) / 10 : value)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
          <p className="text-xs text-slate-500">
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1">Enter</kbd> next rep ·{" "}
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1">Shift</kbd>+<kbd className="rounded border border-slate-200 bg-slate-50 px-1">Enter</kbd> previous ·{" "}
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1">Tab</kbd> next column
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={undo} disabled={!history.length}
              title={history.length ? `Undo: ${history.at(-1)!.label} back to ${history.at(-1)!.before || "0"}` : "Nothing to undo"}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-[#1EA0DA] hover:text-[#1EA0DA] disabled:pointer-events-none disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 14 4 9l5-5" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" strokeLinecap="round" />
              </svg>
              Undo{history.length > 1 ? ` (${history.length})` : ""}
            </button>
            <button type="button" onClick={clearEdits} disabled={!dirty}
              title={dirty ? `Put every cell back to the saved ${noun}` : "No edits to clear"}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-red-300 hover:text-red-600 disabled:pointer-events-none disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
              Clear edits
            </button>
            <span className="mx-1 h-6 w-px bg-[#E2E8F0]" aria-hidden="true" />
            {dirty > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-amber-700">
                <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                Unsaved changes ({dirty} {dirty === 1 ? "cell" : "cells"})
              </span>
            ) : (
              <span className="text-sm text-slate-400">All changes saved</span>
            )}
            <button type="submit" style={{ backgroundColor: GREEN }}
              className="inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-[#61A644]/40 focus-visible:outline-none">
              Save {noun}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
