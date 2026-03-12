"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Activity, Building2, Clock3, DatabaseZap, Gauge, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartShell } from "@/components/dashboard/chart-shell";
import { MetricCard } from "@/components/dashboard/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { PageTransition } from "@/components/ui/page-transition";
import { BackendNotice } from "@/components/ui/backend-notice";
import { getApiErrorMessage, getOverviewData } from "@/lib/api";
import type { OverviewResponse } from "@/lib/types";
import { formatDemand } from "@/lib/utils";

const cardIcons = [Activity, Clock3, Building2, Gauge] as const;

const zoneSeries = [
  { key: "residential", name: "Residential", color: "#7dd3fc" },
  { key: "industrial", name: "Industrial", color: "#ff6f7d" },
  { key: "commercial", name: "Commercial", color: "#5de4c7" },
  { key: "itCorridor", name: "IT Corridor", color: "#69a9ff" },
  { key: "evCharging", name: "EV Charging Zone", color: "#f5c26b" },
] as const;

const zoneKeyMap: Record<string, string> = Object.fromEntries(zoneSeries.map((series) => [series.name, series.key]));

type ZoneVisual = {
  frontStart: string;
  frontEnd: string;
  sideStart: string;
  sideEnd: string;
  topStart: string;
  topEnd: string;
  beamStart: string;
  beamEnd: string;
  rgb: string;
};

const zoneVisuals: Record<string, ZoneVisual> = {
  Residential: {
    frontStart: "#79f2ff",
    frontEnd: "#1687ff",
    sideStart: "#0f67ff",
    sideEnd: "#071c4f",
    topStart: "#ddffff",
    topEnd: "#66d3ff",
    beamStart: "rgba(121,242,255,0.46)",
    beamEnd: "rgba(121,242,255,0)",
    rgb: "121,242,255",
  },
  Industrial: {
    frontStart: "#ff8aa6",
    frontEnd: "#ff3b66",
    sideStart: "#d11853",
    sideEnd: "#4a0820",
    topStart: "#ffd8e3",
    topEnd: "#ff7b94",
    beamStart: "rgba(255,122,154,0.44)",
    beamEnd: "rgba(255,122,154,0)",
    rgb: "255,122,154",
  },
  Commercial: {
    frontStart: "#7bffe0",
    frontEnd: "#10d6b0",
    sideStart: "#0aa88d",
    sideEnd: "#04352d",
    topStart: "#dbfff4",
    topEnd: "#6cf8d3",
    beamStart: "rgba(123,255,224,0.42)",
    beamEnd: "rgba(123,255,224,0)",
    rgb: "123,255,224",
  },
  "IT Corridor": {
    frontStart: "#9cc4ff",
    frontEnd: "#4f8dff",
    sideStart: "#2b60dc",
    sideEnd: "#091d4c",
    topStart: "#ebf3ff",
    topEnd: "#83b3ff",
    beamStart: "rgba(125,169,255,0.42)",
    beamEnd: "rgba(125,169,255,0)",
    rgb: "125,169,255",
  },
  "EV Charging Zone": {
    frontStart: "#ffe58d",
    frontEnd: "#ff9b3d",
    sideStart: "#d46f1a",
    sideEnd: "#4f2403",
    topStart: "#fff3d2",
    topEnd: "#ffcd63",
    beamStart: "rgba(255,197,102,0.4)",
    beamEnd: "rgba(255,197,102,0)",
    rgb: "255,197,102",
  },
};

const defaultZoneVisual = zoneVisuals.Residential;

type ZoneTrendPoint = {
  label: string;
  total: number;
} & Record<string, number | string>;

function getZoneVisual(zone: string) {
  return zoneVisuals[zone] ?? defaultZoneVisual;
}

function zoneProfile(zone: string, hour: number) {
  if (zone === "Residential") {
    return 0.95 + 0.18 * Math.exp(-((hour - 7) ** 2) / 12) + 0.34 * Math.exp(-((hour - 20) ** 2) / 8);
  }
  if (zone === "Industrial") {
    return 1.02 + 0.32 * Math.exp(-((hour - 13) ** 2) / 13);
  }
  if (zone === "Commercial") {
    return 0.93 + 0.28 * Math.exp(-((hour - 13) ** 2) / 14);
  }
  if (zone === "IT Corridor") {
    return 0.99 + 0.24 * Math.exp(-((hour - 15) ** 2) / 18);
  }
  return 0.84 + 0.41 * Math.exp(-((hour - 21) ** 2) / 10) + 0.12 * Math.exp(-((hour - 9) ** 2) / 15);
}

function ZoneTrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="min-w-[220px] rounded-[22px] border border-white/10 bg-[#08101d]/95 px-4 py-4 shadow-[0_20px_60px_rgba(2,6,23,0.65)] backdrop-blur-xl">
      <p className="text-xs uppercase tracking-[0.28em] text-slate-500">{label}</p>
      <div className="mt-3 space-y-2">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
              <span className="text-slate-300">{entry.name}</span>
            </div>
            <span className="font-medium text-white">{formatDemand(Number(entry.value ?? 0))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ZoneComparisonTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: { zone?: string } }>;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  const zone = String(payload[0]?.payload?.zone ?? "Zone");
  const visual = getZoneVisual(zone);

  return (
    <div className="min-w-[220px] rounded-[24px] border border-white/10 bg-[#08101d]/95 px-4 py-4 shadow-[0_20px_60px_rgba(2,6,23,0.68)] backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full shadow-[0_0_18px_currentColor]"
          style={{ color: visual.frontStart, backgroundColor: visual.frontStart }}
        />
        <p className="text-sm font-medium text-white">{zone}</p>
      </div>
      <p className="mt-3 text-[11px] uppercase tracking-[0.28em] text-slate-500">Live Zone Demand</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-white">{formatDemand(Number(payload[0]?.value ?? 0))}</p>
    </div>
  );
}

function getZoneLabelLines(zone: string) {
  if (zone === "EV Charging Zone") {
    return ["EV Charging", "Zone"];
  }

  return [zone];
}

function ZoneAxisTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const label = String(payload?.value ?? "");
  const lines = getZoneLabelLines(label);

  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={18} textAnchor="middle" fill="#9eb1d1" fontSize={12} letterSpacing="0.03em">
        {lines.map((line, index) => (
          <tspan key={`${label}-${line}`} x={0} dy={index === 0 ? 0 : 13}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function HolographicBarShape(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: { zone?: string };
  index?: number;
}) {
  const { x = 0, y = 0, width = 0, height = 0, payload, index = 0 } = props;

  if (height <= 0 || width <= 0) {
    return null;
  }

  const zone = String(payload?.zone ?? `zone-${index + 1}`);
  const zoneId = zoneKeyMap[zone] ?? `zone-${index + 1}`;
  const visual = getZoneVisual(zone);
  const depth = Math.min(20, Math.max(12, width * 0.22));
  const lift = Math.min(14, Math.max(9, width * 0.18));
  const frontWidth = Math.max(18, width - depth);
  const frontHeight = Math.max(24, height - lift);
  const frontX = x;
  const frontY = y + lift;
  const topPoints = [
    `${frontX},${frontY}`,
    `${frontX + depth * 0.62},${y}`,
    `${frontX + width},${y}`,
    `${frontX + frontWidth},${frontY}`,
  ].join(" ");
  const sidePoints = [
    `${frontX + frontWidth},${frontY}`,
    `${frontX + width},${y}`,
    `${frontX + width},${y + frontHeight}`,
    `${frontX + frontWidth},${frontY + frontHeight}`,
  ].join(" ");
  const beamWidth = Math.max(14, frontWidth * 0.46);
  const beamX = frontX + frontWidth * 0.27;
  const beamY = Math.max(0, y - 26);
  const baseY = frontY + frontHeight + 5;

  return (
    <g filter={`url(#bar-shadow-${zoneId})`}>
      <ellipse cx={frontX + frontWidth * 0.58} cy={baseY} rx={frontWidth * 0.62} ry={9} fill={`url(#halo-${zoneId})`} />
      <rect x={beamX} y={beamY} width={beamWidth} height={height + 24} rx={beamWidth / 2} fill={`url(#beam-${zoneId})`} opacity={0.8} />
      <polygon points={topPoints} fill={`url(#top-${zoneId})`} stroke="rgba(255,255,255,0.24)" strokeLinejoin="round" />
      <rect
        x={frontX}
        y={frontY}
        width={frontWidth}
        height={frontHeight}
        rx={10}
        fill={`url(#front-${zoneId})`}
        stroke="rgba(255,255,255,0.12)"
      />
      <polygon points={sidePoints} fill={`url(#side-${zoneId})`} stroke="rgba(255,255,255,0.12)" strokeLinejoin="round" />
      <rect
        x={frontX + frontWidth * 0.12}
        y={frontY + 12}
        width={Math.max(4, frontWidth * 0.1)}
        height={Math.max(18, frontHeight - 24)}
        rx={4}
        fill="rgba(255,255,255,0.15)"
      />
      <path
        d={`M ${frontX + 4} ${frontY + 12} H ${frontX + frontWidth - 6}`}
        stroke={`rgba(${visual.rgb},0.38)`}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <circle cx={frontX + frontWidth * 0.86} cy={frontY + 10} r={2.4} fill="rgba(255,255,255,0.82)" />
    </g>
  );
}

export default function OverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    try {
      const payload = await getOverviewData();
      setData(payload);
      setError(null);
    } catch (currentError) {
      setError(getApiErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  const zoneTrendData = useMemo<ZoneTrendPoint[]>(() => {
    if (!data) {
      return [];
    }

    const shares = data.zone_comparison.reduce<Record<string, number>>((accumulator, zone) => {
      accumulator[zone.zone] = zone.demand;
      return accumulator;
    }, {});
    const totalShare = Object.values(shares).reduce((sum, value) => sum + value, 0) || 1;

    return data.hourly_consumption.map((point) => {
      const hour = Number(point.label.split(":")[0] ?? 0);
      const weights = data.zone_comparison.map((zone) => ({
        zone: zone.zone,
        key: zoneKeyMap[zone.zone],
        raw: (shares[zone.zone] / totalShare) * zoneProfile(zone.zone, hour),
      }));
      const weightTotal = weights.reduce((sum, weight) => sum + weight.raw, 0) || 1;

      return weights.reduce<ZoneTrendPoint>(
        (row, weight) => {
          if (weight.key) {
            row[weight.key] = Number(((point.demand * weight.raw) / weightTotal).toFixed(1));
          }
          return row;
        },
        { label: point.label, total: point.demand }
      );
    });
  }, [data]);

  const zoneRankingData = useMemo(() => (data ? [...data.zone_ranking].sort((left, right) => right.demand - left.demand) : []), [data]);
  const maxZoneRankingDemand = zoneRankingData[0]?.demand ?? 1;
  const rankingMarks = [0, 25, 50, 75, 100];
  const latestZoneSnapshot = (zoneTrendData[zoneTrendData.length - 1] ?? {}) as Record<string, number | string>;

  const cards = data ? [
    {
      label: "Total Demand",
      value: formatDemand(data.metrics.total_demand),
      detail: "Live modeled load across the connected city distribution network.",
    },
    {
      label: "Peak Demand Time",
      value: data.metrics.peak_demand_time,
      detail: "The next citywide peak window based on the 24-hour AI forecast.",
    },
    {
      label: "Active Zones",
      value: `${data.metrics.active_zones}`,
      detail: "Zones currently monitored by the intelligent orchestration layer.",
    },
    {
      label: "Efficiency Score",
      value: `${data.metrics.efficiency_score.toFixed(1)}%`,
      detail: "Composite score balancing demand pressure against renewable usage.",
    },
  ] : [];

  if (!data) {
    return (
      <PageTransition>
        <div className="space-y-8 pb-8">
          <PageHeader eyebrow="Overview" title="City energy analytics in one view" description="A real-time operating snapshot of total city demand, zone performance, peak behavior, and model confidence for smart-grid decision support." />
          <BackendNotice
            tone={loading ? "loading" : "error"}
            title={loading ? "Loading backend overview" : "Backend overview unavailable"}
            message={loading ? "Requesting live overview metrics, zone analytics, and forecast context from FastAPI." : error ?? "Unable to load overview data from the backend."}
            action={!loading ? (
              <button type="button" onClick={() => void loadOverview()} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:border-sky-400/25 hover:bg-sky-400/10">
                Retry connection
              </button>
            ) : null}
          />
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="space-y-8 pb-8">
        <PageHeader
          eyebrow="Overview"
          title="City energy analytics in one view"
          description="A real-time operating snapshot of total city demand, zone performance, peak behavior, and model confidence for smart-grid decision support."
          actions={
            <div className="flex flex-col gap-2 md:items-end">
              <div className="status-pill rounded-full px-4 py-2 text-sm text-slate-300">
                Model MAE {data.metrics.mae.toFixed(2)} | RMSE {data.metrics.rmse.toFixed(2)}
              </div>
              <div className="status-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-slate-300">
                <DatabaseZap className="h-4 w-4 text-sky-300" />
                {data.data_source.label}
              </div>
            </div>
          }
        />

        {data.data_source.note ? (
          <section className="glass-panel rounded-[28px] border border-amber-400/15 px-5 py-4 text-sm leading-7 text-slate-300">
            <div className="flex items-start gap-3">
              <DatabaseZap className="mt-1 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-medium text-white">Dataset source</p>
                <p className="mt-1 text-slate-400">{data.data_source.note}</p>
                <p className="mt-2 text-xs uppercase tracking-[0.24em] text-slate-500">
                  Prepared rows {data.data_source.prepared_rows}
                  {data.data_source.households ? ` | Households ${data.data_source.households}` : ""}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {cards.map((card, index) => (
            <MetricCard key={card.label} {...card} icon={cardIcons[index]} index={index} />
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          <ChartShell
            title="Energy Consumption Today"
            description="A 24-hour multi-zone signal board showing how each city sector contributes across the day."
          >
            <div className="energy-trend-panel relative overflow-hidden rounded-[28px] border border-white/6 px-4 py-4 md:px-5">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(105,169,255,0.16),transparent_32%),radial-gradient(circle_at_top_right,rgba(93,228,199,0.12),transparent_28%),linear-gradient(180deg,rgba(6,12,24,0.96),rgba(4,8,18,0.72))]" />
              <div className="relative z-10">
                <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                  {zoneSeries.map((series, index) => (
                    <motion.div
                      key={series.key}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.32, delay: index * 0.05 }}
                      whileHover={{ y: -3 }}
                      className="rounded-2xl border border-white/8 bg-white/[0.035] px-4 py-3 backdrop-blur-xl"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full shadow-[0_0_16px_currentColor]" style={{ color: series.color, backgroundColor: series.color }} />
                          <span className="text-sm text-slate-300">{series.name}</span>
                        </div>
                        <TrendingUp className="h-4 w-4" style={{ color: series.color }} />
                      </div>
                      <p className="mt-3 text-xl font-semibold tracking-tight text-white">
                        {formatDemand(Number(latestZoneSnapshot[series.key] ?? 0))}
                      </p>
                    </motion.div>
                  ))}
                </div>

                <div className="h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={zoneTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        {zoneSeries.map((series) => (
                          <linearGradient key={series.key} id={`${series.key}-stroke`} x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor={series.color} stopOpacity={0.35} />
                            <stop offset="45%" stopColor={series.color} stopOpacity={1} />
                            <stop offset="100%" stopColor={series.color} stopOpacity={0.75} />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 8" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#8ea0bf", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={18}
                      />
                      <YAxis
                        tick={{ fill: "#8ea0bf", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                        width={48}
                        tickFormatter={(value: number) => `${Math.round(value)}`}
                      />
                      <Tooltip content={<ZoneTrendTooltip />} />
                      {zoneSeries.map((series, index) => (
                        <Line
                          key={series.key}
                          type="monotone"
                          dataKey={series.key}
                          name={series.name}
                          stroke={`url(#${series.key}-stroke)`}
                          strokeWidth={series.name === "Industrial" ? 3.4 : 2.4}
                          dot={false}
                          activeDot={{
                            r: 5,
                            fill: series.color,
                            stroke: "rgba(2,6,23,0.9)",
                            strokeWidth: 2,
                          }}
                          animationDuration={1000 + index * 150}
                          animationEasing="ease-out"
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </ChartShell>

          <ChartShell title="Zone Comparison" description="Current demand across the main smart city energy districts.">
            <div className="zone-comparison-panel relative overflow-hidden rounded-[28px] border border-white/6 px-4 py-4 md:px-5">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(109,179,255,0.12),transparent_36%),linear-gradient(180deg,rgba(5,10,22,0.98),rgba(4,8,18,0.72))]" />
              <div className="pointer-events-none absolute inset-x-10 bottom-12 h-20 rounded-full bg-[radial-gradient(circle,rgba(105,169,255,0.24),transparent_68%)] blur-3xl" />
              <div className="pointer-events-none absolute inset-x-12 bottom-10 h-px bg-gradient-to-r from-transparent via-sky-300/70 to-transparent" />
              <div className="relative z-10 h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.zone_comparison} margin={{ top: 26, right: 4, left: -18, bottom: 10 }} barCategoryGap="16%">
                    <defs>
                      {data.zone_comparison.map((entry) => {
                        const zoneId = zoneKeyMap[entry.zone] ?? entry.zone.toLowerCase().replace(/\s+/g, "-");
                        const visual = getZoneVisual(entry.zone);
                        return (
                          <g key={zoneId}>
                            <linearGradient id={`front-${zoneId}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={visual.frontStart} />
                              <stop offset="100%" stopColor={visual.frontEnd} />
                            </linearGradient>
                            <linearGradient id={`side-${zoneId}`} x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor={visual.sideStart} />
                              <stop offset="100%" stopColor={visual.sideEnd} />
                            </linearGradient>
                            <linearGradient id={`top-${zoneId}`} x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor={visual.topStart} />
                              <stop offset="100%" stopColor={visual.topEnd} />
                            </linearGradient>
                            <linearGradient id={`beam-${zoneId}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={visual.beamStart} />
                              <stop offset="100%" stopColor={visual.beamEnd} />
                            </linearGradient>
                            <radialGradient id={`halo-${zoneId}`} cx="50%" cy="50%" r="65%">
                              <stop offset="0%" stopColor={`rgba(${visual.rgb},0.44)`} />
                              <stop offset="70%" stopColor={`rgba(${visual.rgb},0.16)`} />
                              <stop offset="100%" stopColor={`rgba(${visual.rgb},0)`} />
                            </radialGradient>
                            <filter id={`bar-shadow-${zoneId}`} x="-40%" y="-30%" width="180%" height="220%">
                              <feDropShadow dx="0" dy="0" stdDeviation="10" floodColor={visual.frontStart} floodOpacity="0.24" />
                              <feDropShadow dx="5" dy="14" stdDeviation="14" floodColor="#020617" floodOpacity="0.46" />
                            </filter>
                          </g>
                        );
                      })}
                    </defs>
                    <CartesianGrid stroke="rgba(120,150,200,0.12)" strokeDasharray="4 12" vertical={false} />
                    <XAxis dataKey="zone" tickLine={false} axisLine={false} tick={<ZoneAxisTick />} interval={0} height={62} />
                    <YAxis
                      tick={{ fill: "#8ea0bf", fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={40}
                      tickFormatter={(value: number) => `${Math.round(value)}`}
                    />
                    <Tooltip cursor={{ fill: "rgba(148,163,184,0.04)" }} content={<ZoneComparisonTooltip />} />
                    <Bar dataKey="demand" shape={<HolographicBarShape />} maxBarSize={72} animationDuration={1500} animationEasing="ease-out" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </ChartShell>
        </section>

        <ChartShell title="Zone Ranking" description="Horizontal ranking of the city zones by current energy consumption.">
          <div className="zone-ranking-panel relative overflow-hidden rounded-[28px] border border-white/6 px-4 py-5 md:px-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(125,169,255,0.16),transparent_32%),radial-gradient(circle_at_85%_18%,rgba(93,228,199,0.12),transparent_24%),linear-gradient(180deg,rgba(6,12,24,0.96),rgba(4,8,18,0.74))]" />
            <div className="pointer-events-none absolute inset-x-8 top-3 h-24 rounded-full bg-[radial-gradient(circle,rgba(105,169,255,0.16),transparent_68%)] blur-3xl" />
            <div className="relative z-10">
              <div className="hidden md:grid md:grid-cols-[148px_minmax(0,1fr)_68px] md:items-end md:gap-4">
                <div />
                <div className="grid grid-cols-5 px-3">
                  {rankingMarks.map((mark) => (
                    <div key={mark} className="relative text-right text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500">
                      {mark}
                      <span className="absolute bottom-[-18px] right-0 h-4 w-px bg-white/10" />
                    </div>
                  ))}
                </div>
                <div className="text-right text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500">Peak</div>
              </div>

              <div className="mt-4 space-y-4 md:space-y-5">
                {zoneRankingData.map((entry, index) => {
                  const visual = getZoneVisual(entry.zone);
                  const rankShare = entry.demand / maxZoneRankingDemand;
                  const rankPercent = Math.round(rankShare * 100);
                  const rankingFillStyle = {
                    "--ranking-rgb": visual.rgb,
                    "--ranking-glow": visual.frontStart,
                    background: `linear-gradient(90deg, ${visual.topStart} 0%, ${visual.frontStart} 20%, ${visual.frontEnd} 72%, rgba(${visual.rgb},0.58) 100%)`,
                    boxShadow: `0 14px 28px rgba(${visual.rgb},0.22), inset 0 1px 0 rgba(255,255,255,0.32)`,
                  } as CSSProperties;

                  return (
                    <motion.div
                      key={entry.zone}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: index * 0.08 }}
                      className="grid items-center gap-3 md:grid-cols-[148px_minmax(0,1fr)_68px] md:gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="zone-ranking-badge flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                          style={{ boxShadow: `0 0 20px rgba(${visual.rgb},0.24)` }}
                        >
                          {index + 1}
                        </div>
                        <div className="leading-tight text-slate-200">
                          {getZoneLabelLines(entry.zone).map((line) => (
                            <div key={`${entry.zone}-${line}`} className="text-sm font-medium md:text-[15px]">
                              {line}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="zone-ranking-track relative h-[54px] overflow-hidden rounded-[22px]">
                        <div className="zone-ranking-grid absolute inset-0 rounded-[22px]" />
                        <motion.div
                          className="zone-ranking-fill absolute inset-y-[5px] left-[5px] rounded-[18px]"
                          initial={{ width: 0, opacity: 0.7 }}
                          animate={{ width: `calc(${rankPercent}% - 10px)`, opacity: 1 }}
                          transition={{ duration: 1.15, delay: 0.12 + index * 0.1, ease: [0.16, 1, 0.3, 1] }}
                          style={rankingFillStyle}
                        />
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 rounded-[22px] blur-2xl"
                          style={{
                            width: `${Math.max(rankPercent, 14)}%`,
                            background: `linear-gradient(90deg, rgba(${visual.rgb},0.2), rgba(${visual.rgb},0))`,
                          }}
                        />
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-semibold tracking-tight text-white">{rankPercent}%</div>
                        <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">{formatDemand(entry.demand)}</div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </ChartShell>
      </div>
    </PageTransition>
  );
}








