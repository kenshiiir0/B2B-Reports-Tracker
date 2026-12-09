"use client";
import { useState, type ReactNode } from "react";

/**
 * Segmented pill tabs over server-rendered panels. Every panel is rendered once (they are cheap tables)
 * and only the selected one is shown, so switching tabs needs no request.
 */
export function PillTabs({ tabs, initial, aside }: {
  tabs: { key: string; label: string; content: ReactNode }[]; initial?: string; aside?: ReactNode;
}) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
        <div className="inline-flex flex-wrap rounded-lg border border-[#E2E8F0] bg-slate-50 p-0.5" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active === t.key}
              onClick={() => setActive(t.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                active === t.key ? "bg-white text-[#0B7FB0] shadow-sm ring-1 ring-[#1EA0DA]/30" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {aside}
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" hidden={active !== t.key}>{t.content}</div>
      ))}
    </>
  );
}
