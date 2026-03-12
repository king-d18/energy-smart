import type {
  AssistantResponse,
  ForecastResponse,
  HealthResponse,
  OverviewResponse,
  PredictionRequest,
  PredictionResponse,
  ZonesResponse,
} from "@/lib/types";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/$/, "");

export class ApiRequestError extends Error {
  status?: number;
  path: string;

  constructor(message: string, path: string, status?: number) {
    super(message);
    this.name = "ApiRequestError";
    this.path = path;
    this.status = status;
  }
}

function extractErrorMessage(payload: unknown, fallback: string) {
  if (typeof payload === "string" && payload.trim()) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    const detail = (payload as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  }

  return fallback;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let payload: unknown = null;

    try {
      payload = await response.json();
    } catch {
      payload = await response.text().catch(() => null);
    }

    throw new ApiRequestError(
      extractErrorMessage(payload, `Backend request failed for ${path}.`),
      path,
      response.status
    );
  }

  return response.json() as Promise<T>;
}

export function getApiBaseUrl() {
  return API_BASE;
}

export function getApiErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "Unable to reach the backend service.";
}

export async function getBackendHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export async function getOverviewData(): Promise<OverviewResponse> {
  return request<OverviewResponse>("/overview");
}

export async function getZonesData(): Promise<ZonesResponse> {
  return request<ZonesResponse>("/zones");
}

export async function getForecastData(): Promise<ForecastResponse> {
  return request<ForecastResponse>("/forecast");
}

export async function predictDemand(input: PredictionRequest): Promise<PredictionResponse> {
  return request<PredictionResponse>("/predict", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function askAssistant(question: string): Promise<AssistantResponse> {
  return request<AssistantResponse>("/assistant", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}
