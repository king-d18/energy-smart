"use client";

import { Activity, DatabaseZap, Radio, RefreshCcw, TriangleAlert } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getApiBaseUrl, getBackendHealth } from "@/lib/api";
import type { HealthResponse } from "@/lib/types";

type BackendStatusContextValue = {
  health: HealthResponse | null;
  loading: boolean;
  error: string | null;
  apiBase: string;
  refresh: () => Promise<void>;
};

const BackendStatusContext = createContext<BackendStatusContextValue | null>(null);

function describeError(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "Unable to reach the FastAPI backend.";
}

export function BackendStatusProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const apiBase = getApiBaseUrl();

  async function refresh() {
    setLoading(true);
    try {
      const payload = await getBackendHealth();
      setHealth(payload);
      setError(null);
    } catch (currentError) {
      setHealth(null);
      setError(describeError(currentError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadStatus() {
      try {
        const payload = await getBackendHealth();
        if (!active) {
          return;
        }
        setHealth(payload);
        setError(null);
      } catch (currentError) {
        if (!active) {
          return;
        }
        setHealth(null);
        setError(describeError(currentError));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStatus();
    const intervalId = window.setInterval(loadStatus, 30000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <BackendStatusContext.Provider value={{ health, loading, error, apiBase, refresh }}>
      {children}
    </BackendStatusContext.Provider>
  );
}

export function useBackendStatus() {
  const value = useContext(BackendStatusContext);

  if (!value) {
    throw new Error("useBackendStatus must be used inside BackendStatusProvider.");
  }

  return value;
}

export function BackendStatusPills() {
  const { health, loading, error } = useBackendStatus();

  return (
    <>
      <div className="status-pill inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-300">
        {error ? <TriangleAlert className="h-4 w-4 text-rose-300" /> : <Activity className="h-4 w-4 text-emerald-300" />}
        {loading ? "Connecting backend" : error ? "Backend offline" : "Backend connected"}
      </div>
      <div className="status-pill inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-300">
        <Radio className="h-4 w-4 text-amber-300" />
        {health ? `${health.rows.toLocaleString()} modeled rows` : "Telemetry unavailable"}
      </div>
      <div className="status-pill inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-300">
        <DatabaseZap className="h-4 w-4 text-sky-300" />
        {health?.data_source.label ?? "FastAPI source pending"}
      </div>
    </>
  );
}

export function BackendStatusCard() {
  const { health, loading, error, apiBase, refresh } = useBackendStatus();

  return (
    <div className="glass-panel rounded-3xl border border-sky-400/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.26em] text-slate-500">Realtime status</p>
          <p className="mt-2 text-lg font-medium text-white">
            {loading ? "Connecting forecast engine" : error ? "Backend connection required" : "Forecast engine online"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:border-sky-400/25 hover:text-white"
          aria-label="Refresh backend status"
        >
          <RefreshCcw className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        {error
          ? error
          : health
            ? `${health.data_source.label} linked to the control center with ${health.rows.toLocaleString()} prepared rows.`
            : "Waiting for FastAPI telemetry to report model and dataset status."}
      </p>
      <p className="mt-3 text-xs uppercase tracking-[0.22em] text-slate-500">{apiBase}</p>
    </div>
  );
}
