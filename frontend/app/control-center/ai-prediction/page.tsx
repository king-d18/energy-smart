"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Leaf, MapPinned, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ChartShell } from "@/components/dashboard/chart-shell";
import { CrystalRenewablePie } from "@/components/prediction/crystal-renewable-pie";
import { EnergyMap } from "@/components/prediction/energy-map";
import { BackendNotice } from "@/components/ui/backend-notice";
import { PageHeader } from "@/components/ui/page-header";
import { PageTransition } from "@/components/ui/page-transition";
import { getApiErrorMessage, getZonesData, predictDemand } from "@/lib/api";
import type { PredictionRequest, PredictionResponse, ZonesResponse } from "@/lib/types";
import { formatDemand, statusTone } from "@/lib/utils";

const zones = ["Residential", "Industrial", "Commercial", "IT Corridor", "EV Charging Zone"];

export default function PredictionPage() {
  const [snapshot, setSnapshot] = useState<ZonesResponse | null>(null);
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [form, setForm] = useState<PredictionRequest>({
    hour: new Date().getHours(),
    temperature: 31,
    humidity: 58,
    zone: "Industrial",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chartData = useMemo(
    () =>
      prediction
        ? [
            { name: "Solar", value: prediction.renewable_contribution.solar },
            { name: "Wind", value: prediction.renewable_contribution.wind },
            { name: "Grid", value: prediction.renewable_contribution.grid },
          ]
        : [],
    [prediction]
  );

  async function loadPredictionWorkspace(currentForm: PredictionRequest) {
    setLoading(true);
    try {
      const [zonePayload, predictionPayload] = await Promise.all([getZonesData(), predictDemand(currentForm)]);
      setSnapshot(zonePayload);
      setPrediction(predictionPayload);
      setError(null);
    } catch (currentError) {
      setError(getApiErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPredictionWorkspace(form);
  }, []);

  async function handlePredict() {
    setLoading(true);
    try {
      const result = await predictDemand(form);
      setPrediction(result);
      setSnapshot((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          zones: current.zones.map((zone) =>
            zone.zone === form.zone ? { ...zone, demand: result.predicted_demand, status: result.zone_status } : zone
          ),
        };
      });
      setError(null);
    } catch (currentError) {
      setError(getApiErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  if (!snapshot || !prediction) {
    return (
      <PageTransition>
        <div className="space-y-8 pb-8">
          <PageHeader
            eyebrow="AI Prediction"
            title="Energy decision engine"
            description="Run scenario-based demand predictions, visualize load intensity on the city map, and trigger operational recommendations before the grid reaches peak stress."
          />
          <BackendNotice
            tone={loading ? "loading" : "error"}
            title={loading ? "Loading prediction workspace" : "Backend prediction workspace unavailable"}
            message={
              loading
                ? "Requesting live zone telemetry and the initial AI prediction from FastAPI."
                : error ?? "Unable to load prediction data from the backend."
            }
            action={
              !loading ? (
                <button
                  type="button"
                  onClick={() => void loadPredictionWorkspace(form)}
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
          eyebrow="AI Prediction"
          title="Energy decision engine"
          description="Run scenario-based demand predictions, visualize load intensity on the city map, and trigger operational recommendations before the grid reaches peak stress."
        />

        {error ? (
          <BackendNotice
            tone="error"
            title="Prediction sync interrupted"
            message={error}
            action={
              <button
                type="button"
                onClick={() => void loadPredictionWorkspace(form)}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:border-sky-400/25 hover:bg-sky-400/10"
              >
                Retry sync
              </button>
            }
          />
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-6">
            <section className="glass-panel rounded-[30px] p-6">
              <div className="mb-5 flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-sky-300" />
                <div>
                  <h3 className="text-xl font-semibold text-white">Prediction Inputs Panel</h3>
                  <p className="text-sm text-slate-400">Adjust environmental conditions and zone context.</p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-sm text-slate-300">
                  <span>Hour</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={form.hour}
                    onChange={(event) => setForm((current) => ({ ...current, hour: Number(event.target.value) }))}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 outline-none transition focus:border-sky-400/40"
                  />
                </label>
                <label className="space-y-2 text-sm text-slate-300">
                  <span>Temperature</span>
                  <input
                    type="number"
                    value={form.temperature}
                    onChange={(event) => setForm((current) => ({ ...current, temperature: Number(event.target.value) }))}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 outline-none transition focus:border-sky-400/40"
                  />
                </label>
                <label className="space-y-2 text-sm text-slate-300">
                  <span>Humidity</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.humidity}
                    onChange={(event) => setForm((current) => ({ ...current, humidity: Number(event.target.value) }))}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 outline-none transition focus:border-sky-400/40"
                  />
                </label>
                <label className="space-y-2 text-sm text-slate-300">
                  <span>Zone</span>
                  <select
                    value={form.zone}
                    onChange={(event) => setForm((current) => ({ ...current, zone: event.target.value }))}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 outline-none transition focus:border-sky-400/40"
                  >
                    {zones.map((zone) => (
                      <option key={zone} value={zone}>
                        {zone}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                onClick={handlePredict}
                disabled={loading}
                className="mt-5 inline-flex items-center rounded-full border border-sky-300/25 bg-sky-400/15 px-5 py-3 text-sm font-medium text-white transition hover:bg-sky-400/22 disabled:opacity-60"
              >
                {loading ? "Predicting..." : "Predict Energy Demand"}
              </button>
            </section>

            <motion.section
              layout
              className="glass-panel rounded-[30px] p-6"
              animate={{ boxShadow: prediction.zone_status === "high" ? "0 24px 80px rgba(255,111,125,0.14)" : "0 24px 80px rgba(15,23,42,0.45)" }}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-400">Prediction Result</p>
                  <h3 className="mt-2 text-4xl font-semibold tracking-tight text-white">
                    {formatDemand(prediction.predicted_demand)}
                  </h3>
                </div>
                <div className={`rounded-full border px-3 py-2 text-sm capitalize ${statusTone(prediction.zone_status)}`}>
                  {prediction.zone_status} demand
                </div>
              </div>
              {prediction.warning ? (
                <div className="mt-5 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                  {prediction.warning}
                </div>
              ) : null}
            </motion.section>
          </div>

          <ChartShell
            title="Smart City Map"
            description="Interactive zone view colored by current demand intensity from low to high."
          >
            <EnergyMap zones={snapshot.zones} selectedZone={form.zone} onZoneSelect={(zone) => setForm((current) => ({ ...current, zone }))} />
            <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-400">
              <span className="status-pill rounded-full px-3 py-1">Green - Low</span>
              <span className="status-pill rounded-full px-3 py-1">Yellow - Medium</span>
              <span className="status-pill rounded-full px-3 py-1">Red - High</span>
            </div>
          </ChartShell>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <ChartShell
            title="Renewable Energy Contribution"
            description="Current supply split between solar, wind, and conventional grid support."
          >
            <CrystalRenewablePie data={chartData} />
          </ChartShell>

          <div className="space-y-6">
            <section className="glass-panel rounded-[30px] p-6">
              <div className="mb-5 flex items-center gap-3">
                <Leaf className="h-5 w-5 text-teal-300" />
                <div>
                  <h3 className="text-xl font-semibold text-white">Energy Efficiency Suggestions</h3>
                  <p className="text-sm text-slate-400">Smart operational actions generated from the forecast.</p>
                </div>
              </div>
              <div className="space-y-3">
                {prediction.suggestions.map((suggestion) => (
                  <div key={suggestion} className="rounded-2xl border border-white/8 bg-white/4 px-4 py-3 text-sm leading-6 text-slate-200">
                    {suggestion}
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-panel rounded-[30px] p-6">
              <div className="mb-5 flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-300" />
                <div>
                  <h3 className="text-xl font-semibold text-white">Anomaly Detection</h3>
                  <p className="text-sm text-slate-400">AI flags unusual demand spikes before they cascade.</p>
                </div>
              </div>
              <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 px-4 py-4 text-sm text-amber-50">
                {prediction.anomaly ?? snapshot.anomaly ?? "No abnormal demand behavior detected in the current snapshot."}
              </div>
              <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">
                <MapPinned className="h-4 w-4 text-sky-300" />
                Zone-aware insights keep operators focused on the highest-risk sectors.
              </div>
            </section>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
