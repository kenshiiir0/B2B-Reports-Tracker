"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps open pages current: when a Zoho sync finishes anywhere (button, auto-sync, scheduled run,
 * history load), the page re-renders with the new numbers. No reload: scroll, filters and open menus stay.
 * Checks every 30 s while the tab is visible, and right away when it comes back into view.
 */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    let known = 0;
    let busy = false;
    async function check() {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch(`/api/data-version?v=${known}`, { cache: "no-store" });
        if (res.ok) {
          const { v } = (await res.json()) as { v: number };
          if (known && v !== known) router.refresh();
          known = v;
        }
      } catch {
        // offline or signed out: try again next time
      } finally {
        busy = false;
      }
    }
    void check();
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [router]);
  return null;
}
