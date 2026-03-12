import { Orbit, ShieldCheck } from "lucide-react";

import { MobileNav } from "@/components/mobile-nav";
import { BackendStatusPills, BackendStatusProvider } from "@/components/system/backend-status";
import { Sidebar } from "@/components/sidebar";

export default function ControlCenterLayout({ children }: { children: React.ReactNode }) {
  const currentDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <BackendStatusProvider>
      <div className="soft-grid min-h-screen px-4 py-4 md:px-6 md:py-6">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-[-12%] top-[-8%] h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />
          <div className="absolute bottom-[-10%] right-[-6%] h-80 w-80 rounded-full bg-teal-400/10 blur-3xl" />
        </div>
        <div className="mx-auto flex max-w-[1500px] gap-6">
          <Sidebar />
          <div className="min-w-0 flex-1 space-y-6">
            <MobileNav />
            <header className="glass-panel flex flex-col gap-4 rounded-[30px] px-6 py-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.32em] text-slate-500">City operations</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">Smart City Energy Control Center</h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="status-pill inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-300">
                  <Orbit className="h-4 w-4 text-sky-300" />
                  {currentDate}
                </div>
                <BackendStatusPills />
                <div className="status-pill inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-300">
                  <ShieldCheck className="h-4 w-4 text-teal-300" />
                  AI secure mode
                </div>
              </div>
            </header>
            <main>{children}</main>
          </div>
        </div>
      </div>
    </BackendStatusProvider>
  );
}
