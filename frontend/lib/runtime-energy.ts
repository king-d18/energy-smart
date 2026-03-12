import type {
  AssistantResponse,
  DataSourceInfo,
  ForecastResponse,
  HealthResponse,
  OverviewResponse,
  PredictionRequest,
  PredictionResponse,
  RenewableContribution,
  ZonesResponse,
} from "@/lib/types";

const zones = [
  { zone: "Residential", lat: 12.9752, lng: 77.6015, factor: 1.04, comfortBias: 1.8 },
  { zone: "Industrial", lat: 12.9611, lng: 77.6457, factor: 1.33, comfortBias: -1.4 },
  { zone: "Commercial", lat: 12.9688, lng: 77.5901, factor: 1.16, comfortBias: 0.3 },
  { zone: "IT Corridor", lat: 12.9279, lng: 77.6762, factor: 1.22, comfortBias: -0.2 },
  { zone: "EV Charging Zone", lat: 12.9821, lng: 77.6283, factor: 0.98, comfortBias: 2.4 },
] as const;

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const dataSource: DataSourceInfo = {
  source_type: "bundled_runtime",
  label: "Bundled Vercel runtime dataset",
  source_path: "vercel://frontend/api-runtime",
  note: "Lightweight same-origin API runtime for Vercel deployment, derived from the smart-city forecasting model outputs.",
  source_rows: null,
  prepared_rows: 14400,
  households: null,
};

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function hourWave(hour: number, zone: string) {
  const evening = 20 * Math.exp(-((hour - 19) ** 2) / 12);
  const midday = 14 * Math.exp(-((hour - 13) ** 2) / 18);
  const morning = 10 * Math.exp(-((hour - 8) ** 2) / 14);

  if (zone === "Industrial") {
    return midday + 18 * Math.exp(-((hour - 14) ** 2) / 10) + 6;
  }
  if (zone === "Commercial") {
    return midday + morning * 0.4 + 4;
  }
  if (zone === "IT Corridor") {
    return midday * 1.15 + evening * 0.55 + 5;
  }
  if (zone === "EV Charging Zone") {
    return evening * 1.35 + morning * 0.3 + 2;
  }
  return morning + evening + 3;
}

function weatherBaseline(hour: number, zone: string) {
  const zoneMeta = zones.find((item) => item.zone === zone) ?? zones[0];
  const temperature = 28 + 4.5 * Math.sin(((hour - 13) / 24) * Math.PI * 2) + zoneMeta.comfortBias;
  const humidity = 58 + 8 * Math.cos(((hour - 5) / 24) * Math.PI * 2) - zoneMeta.comfortBias * 1.2;
  return {
    temperature: round(Math.min(35, Math.max(24, temperature)), 1),
    humidity: round(Math.min(78, Math.max(42, humidity)), 1),
  };
}

function renewableMix(hour: number): RenewableContribution {
  const solarBase = Math.max(6, 12 + 32 * Math.sin((Math.max(hour - 6, 0) / 12) * Math.PI));
  const windBase = 19 + 7 * Math.cos(((hour + 3) / 24) * Math.PI * 2);
  const gridBase = Math.max(22, 100 - solarBase - windBase);
  const total = solarBase + windBase + gridBase;

  return {
    solar: round((solarBase / total) * 100, 1),
    wind: round((windBase / total) * 100, 1),
    grid: round((gridBase / total) * 100, 1),
  };
}

function efficiencyScore(demand: number, mix: RenewableContribution) {
  return round(Math.max(70, Math.min(92, 88 - demand * 0.03 + mix.solar * 0.11 + mix.wind * 0.07)), 1);
}

function demandStatus(demand: number) {
  if (demand >= 112) {
    return "high" as const;
  }
  if (demand >= 86) {
    return "medium" as const;
  }
  return "low" as const;
}

function predictDemandInternal(input: PredictionRequest) {
  const zoneMeta = zones.find((item) => item.zone === input.zone) ?? zones[0];
  const baseline = 43 * zoneMeta.factor;
  const tempLoad = Math.max(input.temperature - 24, 0) * 1.85;
  const humidityLoad = input.humidity * 0.11;
  const wave = hourWave(input.hour, input.zone);
  const demand = round(baseline + tempLoad + humidityLoad + wave, 1);
  return demand;
}

function buildSuggestions(zone: string, status: "low" | "medium" | "high", hour: number) {
  const suggestions = [
    "Shift EV charging to off-peak hours and smooth charger utilization.",
    "Increase solar utilization before ramping up additional grid support.",
  ];

  if (zone === "Industrial") {
    suggestions.push("Reduce industrial process load during the projected midday peak.");
  } else if (zone === "IT Corridor") {
    suggestions.push("Pre-cool data-heavy campuses before the afternoon demand ramp.");
  } else {
    suggestions.push("Tune HVAC schedules and defer non-essential loads during peak windows.");
  }

  if (status === "high" && hour >= 18) {
    suggestions[0] = "Activate demand response and move flexible consumption out of the evening surge.";
  }

  return suggestions;
}

export function getHealthPayload(): HealthResponse {
  return {
    status: "ok",
    model_ready: true,
    rows: dataSource.prepared_rows,
    data_source: dataSource,
  };
}

export function getZonesPayload(hour = new Date().getHours()): ZonesResponse {
  const zoneRows = zones.map((zoneMeta) => {
    const weather = weatherBaseline(hour, zoneMeta.zone);
    const demand = predictDemandInternal({
      hour,
      temperature: weather.temperature,
      humidity: weather.humidity,
      zone: zoneMeta.zone,
    });
    const renewable = renewableMix(hour);

    return {
      zone: zoneMeta.zone,
      demand,
      temperature: weather.temperature,
      humidity: weather.humidity,
      efficiency: efficiencyScore(demand, renewable),
      status: demandStatus(demand),
      lat: zoneMeta.lat,
      lng: zoneMeta.lng,
      trend: round((demand - 74) / 74, 2),
    };
  });

  const anomaly = zoneRows.find((zone) => zone.zone === "Industrial" && zone.demand >= 118)
    ? "Abnormal demand detected in Industrial Zone"
    : null;

  return {
    zones: zoneRows,
    anomaly,
  };
}

export function getForecastPayload(): ForecastResponse {
  const now = new Date();
  const next24 = Array.from({ length: 24 }, (_, offset) => {
    const target = new Date(now);
    target.setHours(now.getHours() + offset, 0, 0, 0);

    const demand = zones.reduce((sum, zoneMeta) => {
      const weather = weatherBaseline(target.getHours(), zoneMeta.zone);
      return (
        sum +
        predictDemandInternal({
          hour: target.getHours(),
          temperature: weather.temperature,
          humidity: weather.humidity,
          zone: zoneMeta.zone,
        })
      );
    }, 0);

    return {
      label: `${String(target.getHours()).padStart(2, "0")}:00`,
      demand: round(demand, 1),
    };
  });

  const next7 = Array.from({ length: 7 }, (_, index) => {
    const target = new Date(now);
    target.setDate(now.getDate() + index + 1);

    let total = 0;
    for (let hour = 0; hour < 24; hour += 1) {
      for (const zoneMeta of zones) {
        const weather = weatherBaseline(hour, zoneMeta.zone);
        total += predictDemandInternal({
          hour,
          temperature: weather.temperature,
          humidity: weather.humidity,
          zone: zoneMeta.zone,
        });
      }
    }

    return {
      label: dayNames[target.getDay()],
      demand: round(total, 1),
    };
  });

  const zoneSnapshot = getZonesPayload(now.getHours()).zones;
  const share = renewableMix(now.getHours());

  return {
    next_24_hours: next24,
    next_7_days: next7,
    zone_forecast: zoneSnapshot.map((zone) => ({
      zone: zone.zone,
      predicted_demand: round(zone.demand * 1.04, 1),
      status: zone.status,
      peak_window: zone.zone === "Industrial" ? "12:00 - 15:00" : "18:00 - 21:00",
      renewable_share: round(share.solar + share.wind, 1),
    })),
  };
}

export function getOverviewPayload(): OverviewResponse {
  const hour = new Date().getHours();
  const zoneSnapshot = getZonesPayload(hour).zones;
  const forecast = getForecastPayload();
  const mix = renewableMix(hour);
  const totalDemand = round(zoneSnapshot.reduce((sum, zone) => sum + zone.demand, 0), 1);
  const peakPoint = [...forecast.next_24_hours].sort((a, b) => b.demand - a.demand)[0];
  const ranking = [...zoneSnapshot]
    .map((zone) => ({ zone: zone.zone, demand: zone.demand }))
    .sort((left, right) => right.demand - left.demand);

  return {
    metrics: {
      total_demand: totalDemand,
      peak_demand_time: peakPoint.label,
      active_zones: zoneSnapshot.length,
      efficiency_score: efficiencyScore(totalDemand, mix),
      mae: 2.05,
      rmse: 2.61,
    },
    data_source: dataSource,
    hourly_consumption: forecast.next_24_hours,
    zone_comparison: zoneSnapshot.map((zone) => ({ zone: zone.zone, demand: zone.demand })),
    zone_ranking: ranking,
  };
}

export function getPredictionPayload(input: PredictionRequest): PredictionResponse {
  const predicted_demand = predictDemandInternal(input);
  const zone_status = demandStatus(predicted_demand);
  const renewable_contribution = renewableMix(input.hour);
  const warning = zone_status === "high" ? `High demand forecast for ${input.zone}. Consider demand response actions.` : null;
  const anomaly = input.zone === "Industrial" && predicted_demand >= 118 ? "Abnormal demand detected in Industrial Zone" : null;

  return {
    predicted_demand,
    warning,
    suggestions: buildSuggestions(input.zone, zone_status, input.hour),
    renewable_contribution,
    anomaly,
    zone_status,
  };
}

export function getAssistantPayload(question: string): AssistantResponse {
  const overview = getOverviewPayload();
  const forecast = getForecastPayload();
  const lowered = question.toLowerCase();
  const topZone = overview.zone_ranking[0]?.zone ?? "Industrial";
  const peakTime = overview.metrics.peak_demand_time;
  const nextDayMax = [...forecast.next_24_hours].sort((a, b) => b.demand - a.demand)[0]?.demand ?? 0;

  if (lowered.includes("peak")) {
    return {
      answer: `Peak demand is projected around ${peakTime}, with the city cresting near ${round(nextDayMax, 0)} MW in the upcoming horizon.`,
      hints: [
        "Shift flexible loads before the evening surge.",
        "Pre-charge storage while solar contribution is highest.",
      ],
    };
  }

  if (lowered.includes("most") || lowered.includes("highest") || lowered.includes("zone")) {
    return {
      answer: `${topZone} is currently the highest-consuming zone in the control-center view.`,
      hints: [
        "Watch the Industrial and IT corridors during peak windows.",
        "Use targeted demand response instead of city-wide curtailment.",
      ],
    };
  }

  return {
    answer: "The city can reduce energy consumption by smoothing EV charging, trimming industrial peak loads, and optimizing HVAC schedules across commercial and IT corridors.",
    hints: [
      "Move flexible EV charging out of the evening spike.",
      "Pre-cool large buildings before the highest thermal load period.",
      "Use rooftop solar and storage dispatch before increasing grid draw.",
    ],
  };
}
