from __future__ import annotations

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

    def build_zone_snapshot(self, at_hour: int | None = None) -> tuple[list[dict[str, float | str]], str | None]:
        dataset = self.model_service.dataset()
        hour = datetime.now().hour if at_hour is None else at_hour
        baselines = self._hourly_baselines(dataset)
        request_rows: list[dict[str, float | str | int]] = []
        meta: list[dict[str, float | str]] = []

        for zone in ZONES:
            zone_hour = baselines[(baselines["zone"] == zone) & (baselines["hour"] == hour)]
            if zone_hour.empty:
                zone_hour = baselines[baselines["zone"] == zone].tail(1)
            baseline = zone_hour.iloc[0]
            request_rows.append(
                {
                    "hour": hour,
                    "temperature": round(float(baseline["temperature"]), 2),
                    "humidity": round(float(baseline["humidity"]), 2),
                    "zone": zone,
                    "day_of_week": datetime.now().weekday(),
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
        baseline = self._daily_zone_baselines(dataset)
        now = datetime.now().replace(minute=0, second=0, microsecond=0)

        next_24_hours: list[dict[str, float | str]] = []
        for offset in range(24):
            target = now + timedelta(hours=offset)
            demand_total = 0.0
            for zone in ZONES:
                subset = baseline[
                    (baseline["zone"] == zone)
                    & (baseline["day_of_week"] == target.weekday())
                    & (baseline["hour"] == target.hour)
                ]
                if subset.empty:
                    subset = baseline[baseline["zone"] == zone].tail(1)
                row = subset.iloc[0]
                demand_total += self.model_service.predict_one(
                    hour=target.hour,
                    temperature=float(row["temperature"]),
                    humidity=float(row["humidity"]),
                    zone=zone,
                )
            next_24_hours.append({"label": target.strftime("%H:%M"), "demand": round(demand_total, 2)})

        next_7_days: list[dict[str, float | str]] = []
        for day_offset in range(7):
            target_date = now.date() + timedelta(days=day_offset + 1)
            demand_total = 0.0
            for zone in ZONES:
                zone_subset = baseline[
                    (baseline["zone"] == zone) & (baseline["day_of_week"] == target_date.weekday())
                ]
                if zone_subset.empty:
                    zone_subset = baseline[baseline["zone"] == zone]
                for _, row in zone_subset.iterrows():
                    demand_total += self.model_service.predict_one(
                        hour=int(row["hour"]),
                        temperature=float(row["temperature"]),
                        humidity=float(row["humidity"]),
                        zone=zone,
                    )
            next_7_days.append({"label": target_date.strftime("%a"), "demand": round(demand_total, 2)})

        snapshot, _ = self.build_zone_snapshot()
        renewable_share = renewable_mix_for_hour(now.hour)["solar"] + renewable_mix_for_hour(now.hour)["wind"]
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
