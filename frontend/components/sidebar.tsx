"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, LayoutGrid, LineChart, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

import { BackendStatusCard } from "@/components/system/backend-status";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/control-center/overview", label: "Overview", icon: LayoutGrid },
  { href: "/control-center/ai-prediction", label: "AI Prediction", icon: Sparkles },
  { href: "/control-center/forecast", label: "Forecast", icon: LineChart },
  { href: "/control-center/ai-assistant", label: "AI Assistant", icon: Bot },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="glass-panel sticky top-6 hidden h-[calc(100vh-3rem)] w-full max-w-[280px] flex-col rounded-[28px] border border-white/10 p-5 lg:flex">
      <div className="mb-8 space-y-4">
        <div className="status-pill inline-flex items-center rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.3em] text-sky-200/80">
          Smart Grid Ops
        </div>
        <div>
          <p className="text-sm text-slate-400">AI Smart City</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Energy Intelligence</h1>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-3">
        {navigation.map((item, index) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <motion.div
              key={item.href}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
            >
              <Link
                href={item.href}
                className={cn(
                  "sidebar-link flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-slate-200",
                  active && "sidebar-link-active"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            </motion.div>
          );
        })}
      </nav>

      <BackendStatusCard />
    </aside>
  );
}
