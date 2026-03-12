from __future__ import annotations

from collections.abc import Iterable

import numpy as np
import pandas as pd


def status_from_demand(demand: float, reference_values: Iterable[float]) -> str:
    values = list(reference_values)
    if not values:
        return "medium"
    low_cutoff = float(np.percentile(values, 35))
    high_cutoff = float(np.percentile(values, 70))
    if demand >= high_cutoff:
        return "high"
    if demand <= low_cutoff:
        return "low"
    return "medium"


def renewable_mix_for_hour(hour: int) -> dict[str, float]:
    solar = max(8, min(52, round(12 + 40 * np.sin(max(hour - 6, 0) / 12 * np.pi), 1)))
    wind = round(20 + 8 * np.cos((hour + 2) / 24 * 2 * np.pi), 1)
    grid = round(max(18, 100 - solar - wind), 1)
    total = solar + wind + grid
    return {
        "solar": round(solar / total * 100, 1),
        "wind": round(wind / total * 100, 1),
        "grid": round(grid / total * 100, 1),
    }


def efficiency_score(total_demand: float, renewable_mix: dict[str, float]) -> float:
    renewable_bonus = renewable_mix["solar"] * 0.18 + renewable_mix["wind"] * 0.12
    demand_penalty = min(total_demand / 12, 18)
    score = 76 + renewable_bonus - demand_penalty
    return round(max(55, min(97, score)), 1)


def build_suggestions(zone: str, demand: float, status: str, renewable_mix: dict[str, float]) -> list[str]:
    suggestions = [
        "Shift EV charging to off-peak windows and stagger non-critical fast-charging sessions.",
        "Increase solar utilization and battery dispatch before pulling incremental grid load.",
    ]
    if zone == "Industrial":
        suggestions.append("Reduce industrial load during the next peak window by rescheduling heavy machinery.")
    if zone == "IT Corridor":
        suggestions.append("Pre-cool large campuses and optimize HVAC setpoints before afternoon ramp-up.")
    if status == "high":
        suggestions.append("Trigger demand response alerts for non-essential equipment in the selected zone.")
    if renewable_mix["solar"] >= renewable_mix["grid"]:
        suggestions.append("Prioritize solar-backed distribution while irradiance remains favorable.")
    return suggestions[:4]


def detect_anomaly(dataset: pd.DataFrame, zone: str, hour: int, demand: float) -> str | None:
    reference = dataset[(dataset["zone"] == zone) & (dataset["hour"] == hour)]["energy_demand"]
    if reference.empty:
        return None
    threshold = reference.mean() + 1.75 * reference.std(ddof=0)
    if demand > threshold:
        return f"Abnormal demand detected in {zone}"
    return None


def answer_question(
    *,
    question: str,
    peak_time: str,
    top_zone: str,
    total_demand: float,
    suggestions: list[str],
    next_day_max: float,
) -> tuple[str, list[str]]:
    lowered = question.lower()
    if "peak" in lowered:
        answer = (
            f"Peak demand is projected around {peak_time}, when citywide load approaches "
            f"{next_day_max:.1f} MW."
        )
    elif "most" in lowered or "highest" in lowered:
        answer = (
            f"{top_zone} is currently the highest-demand zone based on the latest control-center snapshot."
        )
    elif "reduce" in lowered or "save" in lowered or "optimize" in lowered:
        answer = (
            "The fastest reduction comes from shifting flexible EV charging, trimming industrial peak usage, "
            "and increasing renewable dispatch during the daytime window."
        )
    elif "total" in lowered or "city" in lowered:
        answer = f"The city is operating around {total_demand:.1f} MW in the current modeled snapshot."
    else:
        answer = (
            "The control center shows rising demand in the top-load zones. Focus on peak shaping, renewable "
            "utilization, and zone-specific response policies to keep efficiency stable."
        )
    hints = suggestions[:3]
    return answer, hints
