"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

/**
 * Confirmation before every change, and a message after it.
 * - ConfirmProvider (root layout): one modal + the "Saved" messages for the whole app.
 * - ConfirmForm: a <form> that asks first. With `showChanges` the modal lists the fields that differ from what
 *   was loaded (label from data-label / aria-label / the field's <label>). With `success` a green message shows once
 *   the save went through; a failed save shows a red one.
 * - useConfirm(): the same modal for buttons that are not forms (e.g. Sync Zoho).
 */

export type Change = { label: string; from: string; to: string };
type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  tone?: "primary" | "danger";
  changes?: Change[];
  /** true: the form has fields but none were changed, so there is nothing to confirm. */
  nothingChanged?: boolean;
};
type Toast = { id: number; text: string; tone: "ok" | "error" };
type Ctx = { confirm: (o: ConfirmOptions) => Promise<boolean>; notify: (text: string, tone?: Toast["tone"]) => void };

const ConfirmContext = createContext<Ctx | null>(null);

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm needs <ConfirmProvider> in the layout");
  return ctx;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const confirm = useCallback((o: ConfirmOptions) => {
    resolver.current?.(false);
    setOpts(o);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  useEffect(() => {
    if (opts && !dialog.current?.open) dialog.current?.showModal();
  }, [opts]);

  const finish = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    dialog.current?.close();
    setOpts(null);
  };

  const notify = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "ok" ? 5000 : 10000);
  }, []);

  const danger = opts?.tone === "danger";
  return (
    <ConfirmContext.Provider value={{ confirm, notify }}>
      {children}

      <dialog ref={dialog} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); finish(false); }}
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 shadow-xl backdrop:bg-shell/55">
        {opts && (
          <div>
            <div className="flex items-start gap-3 px-5 pt-5">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${danger ? "bg-red-100 text-red-700" : "bg-brand-soft text-brand-hover"}`}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  {danger
                    ? <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
                    : <path d="M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z" strokeLinecap="round" />}
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="confirm-title" className="font-semibold text-slate-900">{opts.nothingChanged ? "Nothing to save" : opts.title}</h2>
                <div className="mt-1 text-sm text-slate-600">
                  {opts.nothingChanged ? "You haven't changed anything on this form yet." : opts.message}
                </div>
              </div>
            </div>
            {!opts.nothingChanged && opts.changes && opts.changes.length > 0 && (
              <div className="mx-5 mt-4 max-h-72 overflow-y-auto rounded-md border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500 uppercase">
                    <tr><th className="px-3 py-2 text-left font-medium">Field</th><th className="px-3 py-2 text-right font-medium">Was</th><th className="px-3 py-2 text-right font-medium">Will be</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {opts.changes.map((c, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 text-slate-800">{c.label}</td>
                        <td className="px-3 py-2 text-right text-slate-400 line-through tabular-nums">{c.from}</td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-900 tabular-nums">{c.to}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              {opts.nothingChanged ? (
                <button type="button" autoFocus onClick={() => finish(false)} className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground hover:bg-brand-hover">OK</button>
              ) : (
                <>
                  <button type="button" autoFocus onClick={() => finish(false)} className="min-h-10 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-brand-soft">Cancel</button>
                  <button type="button" onClick={() => finish(true)}
                    className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold text-white ${danger ? "bg-red-600 hover:bg-red-700" : "bg-brand hover:bg-brand-hover"}`}>
                    {opts.confirmLabel ?? "Yes, save"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </dialog>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} role="status"
            className={`pointer-events-auto flex max-w-lg items-start gap-2 rounded-lg border px-4 py-3 text-sm shadow-lg ${t.tone === "ok" ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}>
            <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              {t.tone === "ok" ? <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />}
            </svg>
            <span>{t.text}</span>
            <button type="button" aria-label="Close" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="ml-2 opacity-60 hover:opacity-100">×</button>
          </div>
        ))}
      </div>
    </ConfirmContext.Provider>
  );
}

// ---------- change detection ----------

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function labelOf(el: Field): string {
  const own = el.dataset.label || el.getAttribute("aria-label");
  if (own) return own;
  const lbl = el.id ? el.form?.querySelector(`label[for="${CSS.escape(el.id)}"]`) : el.closest("label");
  return lbl?.textContent?.trim() || el.name;
}

const show = (v: string) => {
  const t = v.trim();
  if (!t) return "(empty)";
  const n = Number(t.replace(/,/g, ""));
  return /^[\d.,\s]+$/.test(t) && Number.isFinite(n) ? n.toLocaleString("en-PH", { maximumFractionDigits: 2 }) : t;
};
const same = (a: string, b: string) => {
  const na = Number(a.replace(/[₱,\s]/g, "")), nb = Number(b.replace(/[₱,\s]/g, ""));
  if (a.trim() && b.trim() && Number.isFinite(na) && Number.isFinite(nb)) return na === nb;
  return a.trim() === b.trim() || (!a.trim() && Number(b) === 0) || (!b.trim() && Number(a) === 0);
};

/** Fields whose value differs from what the page loaded with. Hidden fields are skipped; passwords never show their value. */
export function formChanges(form: HTMLFormElement): { changes: Change[]; editable: number } {
  const changes: Change[] = [];
  let editable = 0;
  const groups = new Map<string, { label: string; from: string[]; to: string[] }>();
  for (const el of Array.from(form.elements) as Field[]) {
    if (!("name" in el) || !el.name || el.disabled || el.type === "hidden" || (el as HTMLInputElement).readOnly) continue;
    editable++;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (el.checked === el.defaultChecked) continue;
      const text = el.closest("label")?.textContent?.trim() || el.dataset.label || el.value;
      if (el.type === "radio") { if (el.checked) changes.push({ label: el.name, from: "", to: text }); continue; }
      const key = el.dataset.group;
      if (key) {
        const g = groups.get(key) ?? { label: key, from: [], to: [] };
        (el.checked ? g.to : g.from).push(text);
        groups.set(key, g);
      } else changes.push({ label: text, from: el.defaultChecked ? "On" : "Off", to: el.checked ? "On" : "Off" });
      continue;
    }
    if (el instanceof HTMLSelectElement) {
      const was = Array.from(el.options).find((o) => o.defaultSelected) ?? el.options[0];
      const now = el.selectedOptions[0];
      if (was !== now) changes.push({ label: labelOf(el), from: was?.text ?? "(none)", to: now?.text ?? "(none)" });
      continue;
    }
    if (same(el.value, el.defaultValue)) continue;
    const secret = el instanceof HTMLInputElement && el.type === "password";
    changes.push({ label: labelOf(el), from: secret ? "••••" : show(el.defaultValue), to: secret ? "(new)" : show(el.value) });
  }
  for (const g of groups.values()) {
    if (g.to.length) changes.push({ label: `${g.label}: added`, from: "", to: g.to.join(", ") });
    if (g.from.length) changes.push({ label: `${g.label}: removed`, from: g.from.join(", "), to: "" });
  }
  return { changes, editable };
}

const isRedirect = (e: unknown) =>
  typeof e === "object" && e !== null && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT");

/**
 * A form that asks before it submits. `action` is a server action or a useActionState dispatch.
 * `success`: message shown after it went through (leave it out when the page already shows one).
 */
export function ConfirmForm({ action, title, message, confirmLabel, tone, showChanges, success, children, ...rest }:
  Omit<ComponentProps<"form">, "action" | "title"> & {
    action: (fd: FormData) => unknown;
    title: string; message?: ReactNode; confirmLabel?: string; tone?: "primary" | "danger";
    showChanges?: boolean; success?: string;
  }) {
  const { confirm, notify } = useConfirm();
  const approved = useRef(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (approved.current) { approved.current = false; return; } // second pass: let React run the action
    e.preventDefault();
    const form = e.currentTarget;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const diff = showChanges ? formChanges(form) : null;
    const ok = await confirm({
      title, message, confirmLabel, tone,
      changes: diff?.changes, nothingChanged: !!diff && diff.editable > 0 && diff.changes.length === 0,
    });
    if (!ok) return;
    approved.current = true;
    form.requestSubmit(submitter instanceof HTMLButtonElement ? submitter : undefined);
  }

  async function run(fd: FormData) {
    try {
      await action(fd);
    } catch (e) {
      if (isRedirect(e)) { if (success) notify(success); throw e; }
      notify(`Not saved: ${e instanceof Error && e.message ? e.message : "something went wrong. Try again."}`, "error");
      return;
    }
    if (success) notify(success);
  }

  return <form {...rest} action={run} onSubmit={onSubmit}>{children}</form>;
}
