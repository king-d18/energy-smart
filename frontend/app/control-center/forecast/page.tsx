"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartShell } from "@/components/dashboard/chart-shell";
import { CrystalSevenDayBars } from "@/components/forecast/crystal-seven-day-bars";
import { BackendNotice } from "@/components/ui/backend-notice";
import { PageHeader } from "@/components/ui/page-header";
import { PageTransition } from "@/components/ui/page-transition";
import { getApiErrorMessage, getForecastData } from "@/lib/api";
import type { ForecastResponse } from "@/lib/types";
import { formatDemand, statusTone } from "@/lib/utils";

export default function ForecastPage() {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadForecast() {
    setLoading(true);
    try {
      const payload = await getForecastData();
      setData(payload);
      setError(null);
    } catch (currentError) {
      setError(getApiErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadForecast();
  }, []);

  if (!data) {
    return (
      <PageTransition>
        <div className="space-y-8 pb-8">
          <PageHeader
            eyebrow="Forecast"
            title="Future city demand outlook"
            description="Track the next 24 hours, the coming week, and zone-level forecast expectations so operators can prepare demand response plans before stress builds."
          />
          <BackendNotice
            tone={loading ? "loading" : "error"}
            title={loading ? "Loading forecast data" : "Backend forecast unavailable"}
            message={
              loading
                ? "Requesting 24-hour, 7-day, and zone-level forecast data from FastAPI."
                : error ?? "Unable to load forecast data from the backend."
            }
            action={
              !loading ? (
                <button
                  type="button"
                  onClick={() => void loadForecast()}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:border-sky-400/25 hover:bg-sky-400/10"
                >
                  Retry connection
                </button>
              ) : null
            }
          />
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="space-y-8 pb-8">
        <PageHeader
          eyebrow="Forecast"
          title="Future city demand outlook"
          description="Track the next 24 hours, the coming week, and zone-level forecast expectations so operators can prepare demand response plans before stress builds."
        />

        <section className="grid gap-6 xl:grid-cols-2">
          <ChartShell
            title="Next 24 Hour Forecast"
            description="Projected total city demand over the next 24 hours."
          >
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.next_24_hours}>
                  <defs>
                    <linearGradient id="forecastGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#69a9ff" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#69a9ff" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#8ea0bf", fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: "#8ea0bf", fontSize: 12 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#08101d", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16 }}
                    formatter={(value: number) => [formatDemand(value), "Demand"]}
                  />
                  <Area type="monotone" dataKey="demand" stroke="#69a9ff" strokeWidth={3} fill="url(#forecastGlow)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartShell>

          <ChartShell
            title="Next 7 Day Forecast"
            description="Daily demand projection with a medium-term planning horizon."
          >
            <CrystalSevenDayBars data={data.next_7_days} />
          </ChartShell>
        </section>

        <ChartShell
          title="Zone Forecast"
          description="Predicted demand per zone with status level, peak window, and renewable coverage."
        >
          <div className="overflow-hidden rounded-[24px] border border-white/8">
            <div className="grid grid-cols-[1.4fr_1fr_1fr_1fr] gap-4 bg-white/5 px-5 py-4 text-xs uppercase tracking-[0.24em] text-slate-500">
              <span>Zone</span>
              <span>Demand</span>
              <span>Peak window</span>
              <span>Renewables</span>
            </div>
            <div>
              {data.zone_forecast.map((zone) => (
                <div key={zone.zone} className="grid grid-cols-[1.4fr_1fr_1fr_1fr] gap-4 border-t border-white/6 px-5 py-4 text-sm text-slate-200">
                  <div>
                    <p className="font-medium text-white">{zone.zone}</p>
                    <span className={`mt-2 inline-flex rounded-full border px-2 py-1 text-xs capitalize ${statusTone(zone.status)}`}>
                      {zone.status}
                    </span>
                  </div>
                  <div className="font-medium">{formatDemand(zone.predicted_demand)}</div>
                  <div>{zone.peak_window}</div>
                  <div>{zone.renewable_share.toFixed(1)}%</div>
                </div>
              ))}
            </div>
          </div>
        </ChartShell>
      </div>
    </PageTransition>
  );
}
