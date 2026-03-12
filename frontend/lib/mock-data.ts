import type {
  AssistantResponse,
  ForecastResponse,
  OverviewResponse,
  PredictionRequest,
  PredictionResponse,
  RenewableContribution,
  ZonesResponse,
} from "@/lib/types";

const baseZones = [
  {
    zone: "Residential",
    demand: 84.3,
    temperature: 30.5,
    humidity: 60.2,
    efficiency: 83.4,
    status: "medium" as const,
    lat: 12.9752,
    lng: 77.6015,
    trend: 0.21,
  },
  {
    zone: "Industrial",
    demand: 122.8,
    temperature: 32.4,
    humidity: 54.1,
    efficiency: 75.8,
    status: "high" as const,
    lat: 12.9611,
    lng: 77.6457,
    trend: 0.48,
  },
  {
    zone: "Commercial",
    demand: 96.2,
    temperature: 31.2,
    humidity: 57.6,
    efficiency: 81.1,
    status: "medium" as const,
    lat: 12.9688,
    lng: 77.5901,
    trend: 0.28,
  },
  {
    zone: "IT Corridor",
    demand: 108.5,
    temperature: 30.7,
    humidity: 58.3,
    efficiency: 79.6,
    status: "high" as const,
    lat: 12.9279,
    lng: 77.6762,
    trend: 0.34,
  },
  {
    zone: "EV Charging Zone",
    demand: 74.8,
    temperature: 29.8,
    humidity: 61.7,
    efficiency: 85.7,
    status: "low" as const,
    lat: 12.9821,
    lng: 77.6283,
    trend: 0.12,
  },
];

const hourlyConsumption = [
  291, 276, 264, 258, 262, 274, 296, 322, 346, 359, 372, 381,
  389, 398, 404, 396, 388, 401, 426, 439, 432, 401, 364, 326,
].map((demand, index) => ({
  label: `${String(index).padStart(2, "0")}:00`,
  demand,
}));

const next7Days = [
  { label: "Thu", demand: 8192 },
  { label: "Fri", demand: 8360 },
  { label: "Sat", demand: 7915 },
  { label: "Sun", demand: 7750 },
  { label: "Mon", demand: 8484 },
  { label: "Tue", demand: 8626 },
  { label: "Wed", demand: 8541 },
];

export const mockOverviewData: OverviewResponse = {
  metrics: {
    total_demand: 486.6,
    peak_demand_time: "19:00",
    active_zones: 5,
    efficiency_score: 82.8,
    mae: 5.38,
    rmse: 7.14,
  },
  data_source: {
    source_type: "synthetic_fallback",
    label: "Demo fallback dataset",
    source_path: "mock://generated",
    note: "This mock source is shown when the FastAPI backend is unavailable.",
    source_rows: null,
    prepared_rows: 600,
    households: null,
  },
  hourly_consumption: hourlyConsumption,
  zone_comparison: baseZones.map(({ zone, demand }) => ({ zone, demand })),
  zone_ranking: [...baseZones]
    .sort((a, b) => b.demand - a.demand)
    .map(({ zone, demand }) => ({ zone, demand })),
};

export const mockZonesData: ZonesResponse = {
  zones: baseZones,
  anomaly: "Abnormal demand detected in Industrial Zone",
};

export const mockForecastData: ForecastResponse = {
  next_24_hours: hourlyConsumption,
  next_7_days: next7Days,
  zone_forecast: baseZones.map((zone) => ({
    zone: zone.zone,
    predicted_demand: Number((zone.demand * 1.04).toFixed(1)),
    status: zone.status,
    peak_window: zone.zone === "Industrial" ? "12:00 - 15:00" : "18:00 - 21:00",
    renewable_share: zone.zone === "EV Charging Zone" ? 58.1 : 62.4,
  })),
};

function renewableMix(hour: number): RenewableContribution {
  const solar = Math.max(8, Math.min(52, 12 + 38 * Math.sin((Math.max(hour - 6, 0) / 12) * Math.PI)));
  const wind = 20 + 8 * Math.cos(((hour + 2) / 24) * Math.PI * 2);
  const grid = Math.max(18, 100 - solar - wind);
  const total = solar + wind + grid;
  return {
    solar: Number(((solar / total) * 100).toFixed(1)),
    wind: Number(((wind / total) * 100).toFixed(1)),
    grid: Number(((grid / total) * 100).toFixed(1)),
  };
}

export function simulatePrediction(input: PredictionRequest): PredictionResponse {
  const zoneFactor: Record<string, number> = {
    Residential: 1.05,
    Industrial: 1.35,
    Commercial: 1.15,
    "IT Corridor": 1.22,
    "EV Charging Zone": 0.97,
  };

  const hourShape =
    24 * Math.exp(-((input.hour - 19) ** 2) / 18) + 10 * Math.exp(-((input.hour - 13) ** 2) / 22);
  const zoneBoost = zoneFactor[input.zone] ?? 1;
  const predicted_demand = Number(
    (42 * zoneBoost + hourShape + Math.max(input.temperature - 24, 0) * 1.8 + input.humidity * 0.12).toFixed(1)
  );
  const zone_status = predicted_demand > 108 ? "high" : predicted_demand > 82 ? "medium" : "low";
  const renewable_contribution = renewableMix(input.hour);
  const suggestions = [
    "Shift EV charging to off-peak hours and smooth charger utilization.",
    "Increase solar utilization before ramping up additional grid supply.",
    input.zone === "Industrial"
      ? "Reduce industrial process load during the expected peak window."
      : "Apply HVAC optimization in the selected zone to reduce thermal load.",
  ];

  return {
    predicted_demand,
    warning: zone_status === "high" ? `High demand forecast for ${input.zone}.` : null,
    suggestions,
    renewable_contribution,
    anomaly: input.zone === "Industrial" && predicted_demand > 112 ? "Abnormal demand detected in Industrial Zone" : null,
    zone_status,
  };
}

export function simulateAssistant(question: string): AssistantResponse {
  const lowered = question.toLowerCase();
  if (lowered.includes("peak")) {
    return {
      answer: "Peak demand is projected around 19:00, driven by the evening residential and EV charging ramp.",
      hints: [
        "Shift flexible loads before 18:00.",
        "Increase solar-backed storage dispatch in late afternoon.",
      ],
    };
  }
  if (lowered.includes("most") || lowered.includes("highest")) {
    return {
      answer: "Industrial Zone is currently the highest consumer in the control-center snapshot.",
      hints: ["Review industrial load shedding playbooks.", "Watch midday process peaks closely."],
    };
  }
  return {
    answer: "The city can reduce energy consumption by smoothing EV charging, trimming industrial peak demand, and improving HVAC efficiency in the IT and commercial corridors.",
    hints: [
      "Stagger EV fast-charging windows.",
      "Tune industrial operations outside the midday peak.",
      "Pre-cool large buildings before afternoon demand ramps.",
    ],
  };
}
