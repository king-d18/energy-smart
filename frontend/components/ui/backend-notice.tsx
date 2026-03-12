"use client";

import type { ReactNode } from "react";


import { LoaderCircle, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

export function BackendNotice({
  title,
  message,
  tone = "error",
  action,
}: {
  title: string;
  message: string;
  tone?: "error" | "loading" | "info";
  action?: ReactNode;
}) {
  const icon = tone === "loading" ? LoaderCircle : TriangleAlert;
  const Icon = icon;

  return (
    <section
      className={cn(
        "glass-panel flex flex-col gap-4 rounded-[28px] border px-5 py-4 text-sm leading-7 md:flex-row md:items-center md:justify-between",
        tone === "error" && "border-rose-500/18 text-slate-300",
        tone === "loading" && "border-sky-400/16 text-slate-300",
        tone === "info" && "border-white/10 text-slate-300"
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-1 h-4 w-4 shrink-0", tone === "error" && "text-rose-300", tone === "loading" && "animate-spin text-sky-300", tone === "info" && "text-slate-300")} />
        <div>
          <p className="font-medium text-white">{title}</p>
          <p className="mt-1 text-slate-400">{message}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}

