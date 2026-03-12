import { clsx } from "clsx";

import type { DemandStatus } from "@/lib/types";

export function cn(...values: Array<string | undefined | false | null>) {
  return clsx(values);
}

export function formatDemand(value: number) {
  return `${value.toFixed(1)} MW`;
}

export function statusTone(status: DemandStatus) {
  if (status === "high") {
    return "text-rose-300 border-rose-500/30 bg-rose-500/10";
  }
  if (status === "medium") {
    return "text-amber-200 border-amber-400/30 bg-amber-400/10";
  }
  return "text-emerald-200 border-emerald-400/30 bg-emerald-400/10";
}

export function zoneColor(status: DemandStatus) {
  if (status === "high") {
    return "#ff6f7d";
  }
  if (status === "medium") {
    return "#f5c26b";
  }
  return "#5de4c7";
}
