export type DemandStatus = "low" | "medium" | "high";

export type ForecastPoint = {
  label: string;
  demand: number;
};

export type DataSourceInfo = {
  source_type: string;
  label: string;
  source_path: string;
  note: string | null;
  source_rows: number | null;
  prepared_rows: number;
  households: number | null;
};

export type ZoneDemand = {
  zone: string;
  demand: number;
  temperature: number;
  humidity: number;
  efficiency: number;
  status: DemandStatus;
  lat: number;
  lng: number;
  trend: number;
};

export type ZoneDemandSummary = {
  zone: string;
  demand: number;
};

export type RenewableContribution = {
  solar: number;
  wind: number;
  grid: number;
};

export type OverviewResponse = {
  metrics: {
    total_demand: number;
    peak_demand_time: string;
    active_zones: number;
    efficiency_score: number;
    mae: number;
    rmse: number;
  };
  data_source: DataSourceInfo;
  hourly_consumption: ForecastPoint[];
  zone_comparison: ZoneDemandSummary[];
  zone_ranking: ZoneDemandSummary[];
};

export type ZonesResponse = {
  zones: ZoneDemand[];
  anomaly: string | null;
};

export type PredictionRequest = {
  hour: number;
  temperature: number;
  humidity: number;
  zone: string;
};

export type PredictionResponse = {
  predicted_demand: number;
  warning: string | null;
  suggestions: string[];
  renewable_contribution: RenewableContribution;
  anomaly: string | null;
  zone_status: DemandStatus;
};

export type ZoneForecast = {
  zone: string;
  predicted_demand: number;
  status: DemandStatus;
  peak_window: string;
  renewable_share: number;
};

export type ForecastResponse = {
  next_24_hours: ForecastPoint[];
  next_7_days: ForecastPoint[];
  zone_forecast: ZoneForecast[];
};

export type AssistantResponse = {
  answer: string;
  hints: string[];
};

export type HealthResponse = {
  status: string;
  model_ready: boolean;
  rows: number;
  data_source: DataSourceInfo;
};

export type ChatMessage = {
  role: "assistant" | "user";
  content: string;
};
