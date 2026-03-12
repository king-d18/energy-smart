"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState, type CSSProperties } from "react";

import type { ForecastPoint } from "@/lib/types";
import { formatDemand } from "@/lib/utils";

const barPalette = [
  { top: "#4fc8d8", bottom: "#116fbe", plate: "#0b315f", rgb: "79,200,216" },
  { top: "#54bdd9", bottom: "#0d67b0", plate: "#0a2d55", rgb: "84,189,217" },
  { top: "#70b6e4", bottom: "#1657ce", plate: "#112d5e", rgb: "112,182,228" },
  { top: "#7bb9eb", bottom: "#3168d4", plate: "#153062", rgb: "123,185,235" },
  { top: "#de8192", bottom: "#d65269", plate: "#4a1728", rgb: "222,129,146" },
  { top: "#d9768b", bottom: "#c8475f", plate: "#451524", rgb: "217,118,139" },
  { top: "#96acdf", bottom: "#425ecd", plate: "#182b59", rgb: "150,172,223" },
] as const;

function roundForecastCeiling(value: number) {
  if (value <= 0) {
    return 1000;
  }

  const step = value >= 5000 ? 1000 : 500;
  return Math.ceil(value / step) * step;
}

export function CrystalSevenDayBars({ data }: { data: ForecastPoint[] }) {
  const [activeLabel, setActiveLabel] = useState<string | null>(null);

  const ceiling = useMemo(() => roundForecastCeiling(Math.max(...data.map((entry) => entry.demand))), [data]);
  const ticks = useMemo(() => [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(ceiling * ratio)), [ceiling]);

  return (
    <div className="forecast-crystal-shell">
      <div className="forecast-crystal-header flex items-center justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.3em] text-slate-500">Medium Term Demand</p>
        <div className="rounded-full border border-white/8 bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-slate-400 backdrop-blur-xl">
          7 day pulse
        </div>
      </div>

      <div className="forecast-crystal-chart mt-5 grid grid-cols-[52px_minmax(0,1fr)] gap-4">
        <div className="forecast-crystal-yaxis relative h-[320px]">
          {ticks
            .slice()
            .reverse()
            .map((tick, index) => (
              <div key={tick} className="absolute left-0 right-0 flex -translate-y-1/2 justify-end pr-2 text-[11px] text-slate-500" style={{ top: `${(index / (ticks.length - 1)) * 100}%` }}>
                {tick}
              </div>
            ))}
        </div>

        <div className="forecast-crystal-plot relative h-[320px]">
          <div className="forecast-crystal-grid pointer-events-none absolute inset-0">
            {ticks
              .slice()
              .reverse()
              .map((tick, index) => (
                <div key={tick} className="forecast-crystal-grid-line absolute inset-x-0" style={{ top: `${(index / (ticks.length - 1)) * 100}%` }} />
              ))}
          </div>

          <div className="forecast-crystal-bars relative z-10 grid h-full grid-cols-7 items-end gap-3">
            {data.map((entry, index) => {
              const palette = barPalette[index % barPalette.length];
              const height = Math.max(16, (entry.demand / ceiling) * 100);
              const isActive = activeLabel === entry.label;
              const style = {
                "--forecast-top": palette.top,
                "--forecast-bottom": palette.bottom,
                "--forecast-plate": palette.plate,
                "--forecast-rgb": palette.rgb,
              } as CSSProperties;

              return (
                <motion.button
                  type="button"
                  key={entry.label}
                  onFocus={() => setActiveLabel(entry.label)}
                  onBlur={() => setActiveLabel((current) => (current === entry.label ? null : current))}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.08 }}
                  className={`forecast-crystal-column ${isActive ? "forecast-crystal-column--active" : ""}`}
                  style={style}
                >
                  <div className="forecast-crystal-column-inner relative flex h-full flex-col justify-end">
                    <AnimatePresence>
                      {isActive ? (
                        <motion.div
                          key={`${entry.label}-value`}
                          initial={{ opacity: 0, y: 10, scale: 0.92 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.95 }}
                          transition={{ duration: 0.22, ease: "easeOut" }}
                          className="forecast-crystal-value"
                        >
                          {formatDemand(entry.demand)}
                        </motion.div>
                      ) : null}
                    </AnimatePresence>

                    <div
                      className="forecast-crystal-bar-zone relative flex h-[252px] items-end justify-center"
                      onMouseEnter={() => setActiveLabel(entry.label)}
                      onMouseLeave={() => setActiveLabel((current) => (current === entry.label ? null : current))}
                    >
                      <motion.div
                        className="forecast-crystal-bar"
                        initial={{ height: 0, opacity: 0.45 }}
                        animate={{ height: `${height}%`, opacity: 1, y: isActive ? -4 : 0 }}
                        transition={{ duration: 0.9, delay: 0.18 + index * 0.08, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <span className="forecast-crystal-bar-glow" />
                      </motion.div>
                    </div>

                    <div className="forecast-crystal-plate">
                      <span>{entry.label}</span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
