from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta

import pandas as pd

from app.config import ZONE_COORDINATES, ZONES
from app.services.insight_service import (
    build_suggestions,
    detect_anomaly,
    efficiency_score,
    renewable_mix_for_hour,
    status_from_demand,
)
from app.services.model_service import EnergyModelService


class ForecastService:
    def __init__(self, model_service: EnergyModelService) -> None:
        self.model_service = model_service

    def _hourly_baselines(self, dataset: pd.DataFrame) -> pd.DataFrame:
        return (
            dataset.groupby(["zone", "hour"], as_index=False)[["temperature", "humidity"]]
            .mean()
            .sort_values(["zone", "hour"])
        )

    def _daily_zone_baselines(self, dataset: pd.DataFrame) -> pd.DataFrame:
        return (
            dataset.groupby(["zone", "day_of_week", "hour"], as_index=False)[["temperature", "humidity"]]
            .mean()
            .sort_values(["zone", "day_of_week", "hour"])
        )

    def _baseline_payload(self, *, temperature: float, humidity: float) -> dict[str, float]:
        return {
            "temperature": round(float(temperature), 2),
            "humidity": round(float(humidity), 2),
        }

    def _build_hourly_lookup(self, dataset: pd.DataFrame) -> tuple[dict[tuple[str, int], dict[str, float]], dict[str, dict[str, float]]]:
        baselines = self._hourly_baselines(dataset)
        lookup: dict[tuple[str, int], dict[str, float]] = {}
        fallback: dict[str, dict[str, float]] = {}

        for zone in ZONES:
            zone_rows = baselines[baselines["zone"] == zone].sort_values("hour")
            if zone_rows.empty:
                continue

            last_row = zone_rows.iloc[-1]
            fallback[zone] = self._baseline_payload(
                temperature=float(last_row["temperature"]),
                humidity=float(last_row["humidity"]),
            )

            for row in zone_rows.itertuples(index=False):
                lookup[(str(row.zone), int(row.hour))] = self._baseline_payload(
                    temperature=float(row.temperature),
                    humidity=float(row.humidity),
                )

        return lookup, fallback

    def _build_daily_lookup(self, dataset: pd.DataFrame) -> dict[tuple[str, int, int], dict[str, float]]:
        baselines = self._daily_zone_baselines(dataset)
        lookup: dict[tuple[str, int, int], dict[str, float]] = {}

        for row in baselines.itertuples(index=False):
            lookup[(str(row.zone), int(row.day_of_week), int(row.hour))] = self._baseline_payload(
                temperature=float(row.temperature),
                humidity=float(row.humidity),
            )

        return lookup

    def _resolve_baseline(
        self,
        *,
        zone: str,
        hour: int,
        day_of_week: int,
        daily_lookup: dict[tuple[str, int, int], dict[str, float]],
        hourly_lookup: dict[tuple[str, int], dict[str, float]],
        fallback_lookup: dict[str, dict[str, float]],
    ) -> dict[str, float]:
        return (
            daily_lookup.get((zone, day_of_week, hour))
            or hourly_lookup.get((zone, hour))
            or fallback_lookup[zone]
        )

    def build_zone_snapshot(self, at_hour: int | None = None) -> tuple[list[dict[str, float | str]], str | None]:
        dataset = self.model_service.dataset()
        hour = datetime.now().hour if at_hour is None else at_hour
        hourly_lookup, fallback_lookup = self._build_hourly_lookup(dataset)
        current_day = datetime.now().weekday()
        request_rows: list[dict[str, float | str | int]] = []
        meta: list[dict[str, float | str]] = []

        for zone in ZONES:
            baseline = hourly_lookup.get((zone, hour)) or fallback_lookup[zone]
            request_rows.append(
                {
                    "hour": hour,
                    "temperature": baseline["temperature"],
                    "humidity": baseline["humidity"],
                    "zone": zone,
                    "day_of_week": current_day,
                }
            )
            meta.append(
                {
                    "zone": zone,
                    "temperature": round(float(baseline["temperature"]), 1),
                    "humidity": round(float(baseline["humidity"]), 1),
                }
            )

        prediction_frame = pd.DataFrame(request_rows)
        predictions = self.model_service.predict_dataframe(prediction_frame)
        statuses = [status_from_demand(prediction, predictions) for prediction in predictions]

        zones: list[dict[str, float | str]] = []
        anomaly: str | None = None
        lowest = min(predictions) if predictions else 1
        for prediction, status, details in zip(predictions, statuses, meta, strict=True):
            lat, lng = ZONE_COORDINATES[str(details["zone"])]
            renewable_mix = renewable_mix_for_hour(hour)
            efficiency = efficiency_score(prediction, renewable_mix)
            trend = round((prediction / max(lowest, 1)) - 1, 2)
            anomaly = anomaly or detect_anomaly(dataset, str(details["zone"]), hour, prediction)

            zones.append(
                {
                    "zone": details["zone"],
                    "demand": prediction,
                    "temperature": details["temperature"],
                    "humidity": details["humidity"],
                    "efficiency": efficiency,
                    "status": status,
                    "lat": lat,
                    "lng": lng,
                    "trend": trend,
                }
            )

        return zones, anomaly

    def build_city_forecast(self) -> dict[str, list[dict[str, float | str]]]:
        dataset = self.model_service.dataset()
        daily_lookup = self._build_daily_lookup(dataset)
        hourly_lookup, fallback_lookup = self._build_hourly_lookup(dataset)
        now = datetime.now().replace(minute=0, second=0, microsecond=0)

        next_24_requests: list[dict[str, float | str | int]] = []
        next_24_labels: list[str] = []
        next_24_order: list[str] = []
        for offset in range(24):
            target = now + timedelta(hours=offset)
            label = target.strftime("%H:%M")
            next_24_order.append(label)
            for zone in ZONES:
                baseline = self._resolve_baseline(
                    zone=zone,
                    hour=target.hour,
                    day_of_week=target.weekday(),
                    daily_lookup=daily_lookup,
                    hourly_lookup=hourly_lookup,
                    fallback_lookup=fallback_lookup,
                )
                next_24_requests.append(
                    {
                        "hour": target.hour,
                        "temperature": baseline["temperature"],
                        "humidity": baseline["humidity"],
                        "zone": zone,
                        "day_of_week": target.weekday(),
                    }
                )
                next_24_labels.append(label)

        next_24_predictions = self.model_service.predict_dataframe(pd.DataFrame(next_24_requests))
        next_24_totals: dict[str, float] = defaultdict(float)
        for label, prediction in zip(next_24_labels, next_24_predictions, strict=True):
            next_24_totals[label] += prediction
        next_24_hours = [
            {"label": label, "demand": round(next_24_totals[label], 2)} for label in next_24_order
        ]

        next_7_requests: list[dict[str, float | str | int]] = []
        next_7_labels: list[str] = []
        next_7_order: list[str] = []
        for day_offset in range(7):
            target_date = now.date() + timedelta(days=day_offset + 1)
            label = target_date.strftime("%a")
            next_7_order.append(label)
            for hour in range(24):
                for zone in ZONES:
                    baseline = self._resolve_baseline(
                        zone=zone,
                        hour=hour,
                        day_of_week=target_date.weekday(),
                        daily_lookup=daily_lookup,
                        hourly_lookup=hourly_lookup,
                        fallback_lookup=fallback_lookup,
                    )
                    next_7_requests.append(
                        {
                            "hour": hour,
                            "temperature": baseline["temperature"],
                            "humidity": baseline["humidity"],
                            "zone": zone,
                            "day_of_week": target_date.weekday(),
                        }
                    )
                    next_7_labels.append(label)

        next_7_predictions = self.model_service.predict_dataframe(pd.DataFrame(next_7_requests))
        next_7_totals: dict[str, float] = defaultdict(float)
        for label, prediction in zip(next_7_labels, next_7_predictions, strict=True):
            next_7_totals[label] += prediction
        next_7_days = [
            {"label": label, "demand": round(next_7_totals[label], 2)} for label in next_7_order
        ]

        snapshot, _ = self.build_zone_snapshot()
        renewable_mix = renewable_mix_for_hour(now.hour)
        renewable_share = renewable_mix["solar"] + renewable_mix["wind"]
        zone_forecast: list[dict[str, float | str]] = []
        for zone in snapshot:
            demand = float(zone["demand"])
            zone_forecast.append(
                {
                    "zone": str(zone["zone"]),
                    "predicted_demand": round(demand * 1.04, 2),
                    "status": str(zone["status"]),
                    "peak_window": "18:00 - 21:00" if zone["zone"] != "Industrial" else "12:00 - 15:00",
                    "renewable_share": round(renewable_share, 1),
                }
            )

        return {
            "next_24_hours": next_24_hours,
            "next_7_days": next_7_days,
            "zone_forecast": zone_forecast,
        }

    def build_overview(self) -> dict[str, object]:
        metrics = self.model_service.metrics()
        zones, _ = self.build_zone_snapshot()
        forecasts = self.build_city_forecast()
        total_demand = round(sum(float(zone["demand"]) for zone in zones), 2)
        peak_point = max(forecasts["next_24_hours"], key=lambda point: float(point["demand"]))
        renewable_mix = renewable_mix_for_hour(datetime.now().hour)

        comparison = [{"zone": str(zone["zone"]), "demand": float(zone["demand"])} for zone in zones]
        ranking = sorted(comparison, key=lambda item: item["demand"], reverse=True)

        return {
            "metrics": {
                "total_demand": total_demand,
                "peak_demand_time": str(peak_point["label"]),
                "active_zones": len(zones),
                "efficiency_score": efficiency_score(total_demand, renewable_mix),
                "mae": metrics["mae"],
                "rmse": metrics["rmse"],
            },
            "data_source": self.model_service.data_source(),
            "hourly_consumption": forecasts["next_24_hours"],
            "zone_comparison": comparison,
            "zone_ranking": ranking,
        }

    def prediction_payload(
        self,
        *,
        hour: int,
        temperature: float,
        humidity: float,
        zone: str,
    ) -> dict[str, object]:
        dataset = self.model_service.dataset()
        predicted_demand = self.model_service.predict_one(
            hour=hour,
            temperature=temperature,
            humidity=humidity,
            zone=zone,
        )
        snapshot, _ = self.build_zone_snapshot(hour)
        status = status_from_demand(predicted_demand, [float(item["demand"]) for item in snapshot])
        renewable_mix = renewable_mix_for_hour(hour)
        suggestions = build_suggestions(zone, predicted_demand, status, renewable_mix)
        anomaly = detect_anomaly(dataset, zone, hour, predicted_demand)

        warning = None
        if status == "high":
            warning = f"High demand forecast for {zone}. Consider demand response actions."

        return {
            "predicted_demand": predicted_demand,
            "warning": warning,
            "suggestions": suggestions,
            "renewable_contribution": renewable_mix,
            "anomaly": anomaly,
            "zone_status": status,
        }
