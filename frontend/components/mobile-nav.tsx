"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, LayoutGrid, LineChart, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

const items = [
  { href: "/control-center/overview", label: "Overview", icon: LayoutGrid },
  { href: "/control-center/ai-prediction", label: "AI Prediction", icon: Sparkles },
  { href: "/control-center/forecast", label: "Forecast", icon: LineChart },
  { href: "/control-center/ai-assistant", label: "Assistant", icon: Bot },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <div className="glass-panel sticky top-4 z-20 flex gap-2 overflow-x-auto rounded-[22px] p-2 lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-w-fit items-center gap-2 rounded-2xl px-3 py-2 text-sm text-slate-300",
              active ? "sidebar-link-active" : "sidebar-link"
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
