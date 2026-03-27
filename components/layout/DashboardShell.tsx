"use client";

import { ToastProvider } from "@heroui/react";
import type { SessionUser } from "@/lib/auth";
import { ClientProvider } from "@/components/providers/ClientProvider";
import { MobileNav } from "./MobileNav";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

type DashboardShellProps = {
  user: SessionUser;
  children: React.ReactNode;
};

export function DashboardShell({ user, children }: DashboardShellProps) {
  /* HeroUI ToastRegion portals only when visibleToasts.length > 0; wrapping the shell made the dashboard render null. */
  return (
    <>
      <ToastProvider placement="bottom end" />
      <ClientProvider>
        <div className="flex h-dvh flex-col overflow-hidden">
          <Navbar user={user} />
          <MobileNav role={user.role} />
          <div className="flex min-h-0 flex-1 items-stretch overflow-hidden">
            <Sidebar role={user.role} />
            <main className="min-h-0 flex-1 overflow-auto">
              <div className="w-full px-4 py-8 sm:px-6">{children}</div>
            </main>
          </div>
        </div>
      </ClientProvider>
    </>
  );
}
