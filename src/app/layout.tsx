import type { Metadata } from "next";
import { ConfirmProvider } from "@/components/confirm";
import { LiveRefresh } from "@/components/live-refresh";
import { Nav, ScopeBar } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = { title: "B2B Sales Tracker", description: "Values, TLB, Billing Efficiency and Effective Calls" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ConfirmProvider>
          <div className="md:flex">
            <Nav />
            <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 md:px-8"><ScopeBar />{children}</main>
          </div>
        </ConfirmProvider>
        <LiveRefresh />
      </body>
    </html>
  );
}
