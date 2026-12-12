import type { Metadata } from "next";
import { ConfirmProvider } from "@/components/confirm";
import { LiveRefresh } from "@/components/live-refresh";
import { Nav } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = { title: "B2B Sales Tracker", description: "Values, TLB, Billing Efficiency and Effective Calls" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ConfirmProvider>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-brand">Skip to content</a>
          <div className="min-h-dvh lg:flex">
            <Nav />
            <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[100rem] flex-1 px-4 py-6 outline-none sm:px-7 sm:py-8 xl:px-10">{children}</main>
          </div>
        </ConfirmProvider>
        <LiveRefresh />
      </body>
    </html>
  );
}
