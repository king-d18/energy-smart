"use client";

import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  index,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.07 }}
      whileHover={{ y: -6, scale: 1.01 }}
      className="glass-panel data-ring rounded-[28px] p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <h3 className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</h3>
        </div>
        <div className="rounded-2xl border border-sky-400/20 bg-sky-400/10 p-3 text-sky-200">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-6 text-sm leading-6 text-slate-400">{detail}</p>
    </motion.div>
  );
}
