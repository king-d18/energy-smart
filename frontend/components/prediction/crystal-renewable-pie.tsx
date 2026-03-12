"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from "react";

type CrystalPieDatum = {
  name: string;
  value: number;
};

type SliceVisual = {
  topStart: string;
  topEnd: string;
  edgeStart: string;
  edgeEnd: string;
  glow: string;
  rgb: string;
};

const sliceVisuals: Record<string, SliceVisual> = {
  Solar: {
    topStart: "#ffe7a5",
    topEnd: "#f3b34d",
    edgeStart: "#7b4c14",
    edgeEnd: "#2f1805",
    glow: "rgba(255, 211, 125, 0.42)",
    rgb: "255,211,125",
  },
  Wind: {
    topStart: "#b7fff0",
    topEnd: "#44d7b8",
    edgeStart: "#0d5f53",
    edgeEnd: "#052924",
    glow: "rgba(114, 255, 226, 0.38)",
    rgb: "114,255,226",
  },
  Grid: {
    topStart: "#c2d6ff",
    topEnd: "#6e9eff",
    edgeStart: "#163a88",
    edgeEnd: "#081635",
    glow: "rgba(128, 170, 255, 0.4)",
    rgb: "128,170,255",
  },
};

const fallbackVisual = sliceVisuals.Grid;

function polarToCartesian(centerX: number, centerY: number, radius: number, angle: number) {
  const angleInRadians = ((angle - 90) * Math.PI) / 180;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeSlice(centerX: number, centerY: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(centerX, centerY, radius, endAngle);
  const end = polarToCartesian(centerX, centerY, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1;

  return `M ${centerX} ${centerY} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function getVisual(name: string) {
  return sliceVisuals[name] ?? fallbackVisual;
}

function sanitizeId(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function CrystalRenewablePie({ data }: { data: CrystalPieDatum[] }) {
  const total = Math.max(
    data.reduce((sum, item) => sum + item.value, 0),
    1
  );
  const defaultActive = useMemo(() => data.reduce((best, item) => (item.value > best.value ? item : best), data[0] ?? { name: "", value: 0 }).name, [data]);
  const [activeName, setActiveName] = useState(defaultActive);
  const [isHovering, setIsHovering] = useState(false);
  const [glare, setGlare] = useState({ x: 54, y: 18 });

  useEffect(() => {
    setActiveName((current) => (data.some((item) => item.name === current) ? current : defaultActive));
  }, [data, defaultActive]);

  const segments = useMemo(() => {
    const centerX = 210;
    const centerY = 172;
    const radius = 122;
    const depth = 22;
    const gap = 2.6;
    let angleCursor = -84;

    return data.map((item, index) => {
      const sweep = (item.value / total) * 360;
      const startAngle = angleCursor + gap;
      const endAngle = angleCursor + sweep - gap;
      const midAngle = (startAngle + endAngle) / 2;
      const isActive = item.name === activeName;
      const explode = isActive ? 18 : 9;
      const offset = polarToCartesian(0, 0, explode, midAngle);
      const topCenterX = centerX + offset.x;
      const topCenterY = centerY + offset.y;
      const bottomCenterY = topCenterY + depth;
      const visual = getVisual(item.name);
      const id = sanitizeId(item.name);
      const labelPoint = polarToCartesian(topCenterX, topCenterY, radius * 0.72, midAngle);
      const percent = Math.round((item.value / total) * 100);

      angleCursor += sweep;

      return {
        ...item,
        id,
        index,
        visual,
        isActive,
        percent,
        topPath: describeSlice(topCenterX, topCenterY, radius, startAngle, endAngle),
        bottomPath: describeSlice(topCenterX, bottomCenterY, radius, startAngle, endAngle),
        labelX: labelPoint.x,
        labelY: labelPoint.y,
        glowX: topCenterX,
        glowY: topCenterY + 8,
      };
    });
  }, [activeName, data, total]);

  const activeSegment = segments.find((segment) => segment.name === activeName) ?? segments[0];

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setGlare({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
  }

  return (
    <div
      className="renewable-crystal-shell"
      style={{ "--crystal-glare-x": `${glare.x}%`, "--crystal-glare-y": `${glare.y}%` } as CSSProperties}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => {
        setIsHovering(false);
        setActiveName(defaultActive);
        setGlare({ x: 54, y: 18 });
      }}
    >
      <div className="renewable-crystal-head flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <AnimatePresence mode="wait">
          {activeSegment ? (
            <motion.div
              key={activeSegment.name}
              initial={{ opacity: 0, y: 12, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(10px)" }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="renewable-crystal-active rounded-[24px] border border-white/10 px-4 py-4"
            >
              <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Active Source</p>
              <div className="mt-3 flex items-end gap-3">
                <div>
                  <p className="text-lg font-semibold text-white">{activeSegment.name}</p>
                  <p className="mt-1 text-sm text-slate-400">{activeSegment.percent}% of live renewable mix</p>
                </div>
                <div className="text-3xl font-semibold tracking-tight text-white">{activeSegment.value}%</div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="rounded-[22px] border border-white/8 bg-white/[0.035] px-4 py-3 text-right backdrop-blur-xl">
          <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">Crystal Mode</p>
          <p className="mt-2 text-sm text-slate-300">Hover the chart for intensified motion and highlight sweeps.</p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className={`renewable-crystal-stage ${isHovering ? "renewable-crystal-stage--hovered" : ""}`}
      >
        <div className="renewable-crystal-orbit renewable-crystal-orbit--outer" />
        <div className="renewable-crystal-orbit renewable-crystal-orbit--inner" />
        <svg viewBox="0 0 420 360" className="mx-auto h-[340px] w-full max-w-[440px] overflow-visible">
          <defs>
            <radialGradient id="renewable-crystal-core" cx="50%" cy="40%" r="64%">
              <stop offset="0%" stopColor="rgba(160, 198, 255, 0.28)" />
              <stop offset="58%" stopColor="rgba(21, 36, 72, 0.12)" />
              <stop offset="100%" stopColor="rgba(4, 8, 18, 0)" />
            </radialGradient>
            <radialGradient id="renewable-crystal-floor" cx="50%" cy="50%" r="64%">
              <stop offset="0%" stopColor="rgba(15, 23, 42, 0.5)" />
              <stop offset="100%" stopColor="rgba(2, 6, 23, 0)" />
            </radialGradient>
            <filter id="renewable-crystal-shadow" x="-40%" y="-50%" width="180%" height="220%">
              <feDropShadow dx="0" dy="14" stdDeviation="18" floodColor="#020617" floodOpacity="0.56" />
            </filter>
            {segments.map((segment) => (
              <g key={segment.id}>
                <linearGradient id={`renewable-top-${segment.id}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={segment.visual.topStart} />
                  <stop offset="100%" stopColor={segment.visual.topEnd} />
                </linearGradient>
                <linearGradient id={`renewable-edge-${segment.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={segment.visual.edgeStart} />
                  <stop offset="100%" stopColor={segment.visual.edgeEnd} />
                </linearGradient>
                <linearGradient id={`renewable-glass-${segment.id}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
                  <stop offset="40%" stopColor="rgba(255,255,255,0.04)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.18)" />
                </linearGradient>
                <radialGradient id={`renewable-halo-${segment.id}`} cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor={segment.visual.glow} />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </radialGradient>
                <filter id={`renewable-glow-${segment.id}`} x="-40%" y="-40%" width="180%" height="180%">
                  <feDropShadow dx="0" dy="0" stdDeviation="12" floodColor={segment.visual.topStart} floodOpacity="0.34" />
                </filter>
              </g>
            ))}
          </defs>

          <ellipse cx="210" cy="302" rx="140" ry="24" fill="url(#renewable-crystal-floor)" />
          <circle cx="210" cy="170" r="152" fill="url(#renewable-crystal-core)" opacity="0.9" />

          {segments.map((segment, index) => (
            <motion.g
              key={segment.id}
              filter="url(#renewable-crystal-shadow)"
              initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 0.72, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setActiveName(segment.name)}
            >
              <ellipse cx={segment.glowX} cy={segment.glowY + 34} rx={segment.isActive ? 104 : 84} ry={segment.isActive ? 44 : 34} fill={`url(#renewable-halo-${segment.id})`} opacity={segment.isActive ? 0.82 : 0.46} />
              <path d={segment.bottomPath} fill={`url(#renewable-edge-${segment.id})`} opacity={0.96} />
              <path d={segment.topPath} fill={`url(#renewable-top-${segment.id})`} stroke="rgba(255,255,255,0.14)" strokeWidth={1.2} filter={`url(#renewable-glow-${segment.id})`} />
              <path d={segment.topPath} fill={`url(#renewable-glass-${segment.id})`} opacity={segment.isActive ? 0.42 : 0.24} />
              <text
                x={segment.labelX}
                y={segment.labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="rgba(241,245,249,0.96)"
                fontSize={segment.isActive ? 18 : 15}
                fontWeight={700}
                style={{ textShadow: "0 2px 18px rgba(2,6,23,0.85)" }}
              >
                {segment.value}%
              </text>
            </motion.g>
          ))}
        </svg>
      </motion.div>

      <div className="grid gap-3 md:grid-cols-3">
        {segments.map((segment, index) => (
          <motion.button
            type="button"
            key={segment.name}
            onMouseEnter={() => setActiveName(segment.name)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.35 + index * 0.06 }}
            whileHover={{ y: -4, scale: 1.01 }}
            className={`renewable-legend-card rounded-[24px] border px-4 py-4 text-left ${segment.isActive ? "renewable-legend-card--active" : ""}`}
            style={{ "--renewable-rgb": segment.visual.rgb } as CSSProperties}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full shadow-[0_0_18px_currentColor]" style={{ color: segment.visual.topStart, backgroundColor: segment.visual.topStart }} />
                <span className="text-sm text-slate-300">{segment.name}</span>
              </div>
              <span className="text-[11px] uppercase tracking-[0.26em] text-slate-500">{segment.percent}%</span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight text-white">{segment.value}%</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8">
              <motion.div
                className="h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${segment.percent}%` }}
                transition={{ duration: 1.05, delay: 0.45 + index * 0.08, ease: [0.16, 1, 0.3, 1] }}
                style={{ background: `linear-gradient(90deg, ${segment.visual.topStart}, ${segment.visual.topEnd})` }}
              />
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
