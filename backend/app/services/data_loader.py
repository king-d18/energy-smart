from __future__ import annotations

import json
import math
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import pandas as pd
from pandas.util import hash_pandas_object

from app.config import DATASET_METADATA_PATH, DATASET_PATH, RAW_DATA_DIRECTORIES, ZONES

SMART_METER_HEADERS = {"lclid", "tstp", "energykwhhh"}
ACORN_REFERENCE_HEADERS = {"maincategories", "categories", "reference"}

ZONE_LOAD_FACTORS = {
    "Residential": 1.0,
    "Commercial": 1.18,
    "Industrial": 1.34,
    "IT Corridor": 1.22,
    "EV Charging Zone": 0.96,
}

ZONE_TEMP_BIAS = {
    "Residential": 0.0,
    "Commercial": 0.7,
    "Industrial": 1.3,
    "IT Corridor": 0.9,
    "EV Charging Zone": 0.2,
}

ZONE_HUMIDITY_BIAS = {
    "Residential": 2.4,
    "Commercial": 0.8,
    "Industrial": -1.8,
    "IT Corridor": -0.9,
    "EV Charging Zone": 1.1,
}


@dataclass
class DatasetMetadata:
    source_type: str
    label: str
    source_path: str
    note: str | None
    source_rows: int | None
    prepared_rows: int
    households: int | None
    source_mtime: float | None
    signature: str


@dataclass
class DatasetBundle:
    frame: pd.DataFrame
    metadata: DatasetMetadata


def _normalize_column(column_name: str) -> str:
    return "".join(character for character in column_name.lower().strip() if character.isalnum())


def _dataset_signature(source_type: str, source_path: str, source_mtime: float | None) -> str:
    return f"{source_type}|{source_path}|{source_mtime if source_mtime is not None else 'none'}"


def _read_csv_with_fallback(file_path: Path, **kwargs) -> pd.DataFrame:
    last_error: Exception | None = None
    for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin1"):
        try:
            return pd.read_csv(file_path, encoding=encoding, **kwargs)
        except UnicodeDecodeError as error:
            last_error = error
            continue
    if last_error is not None:
        raise last_error
    return pd.read_csv(file_path, **kwargs)


def _read_metadata() -> DatasetMetadata | None:
    if not DATASET_METADATA_PATH.exists():
        return None
    with DATASET_METADATA_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    return DatasetMetadata(**payload)


def _write_metadata(metadata: DatasetMetadata) -> None:
    DATASET_METADATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    with DATASET_METADATA_PATH.open("w", encoding="utf-8") as handle:
        json.dump(asdict(metadata), handle, indent=2)


def _read_prepared_dataset() -> pd.DataFrame:
    return prepare_dataset(pd.read_csv(DATASET_PATH))


def _persist_bundle(bundle: DatasetBundle) -> DatasetBundle:
    DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    bundle.frame.to_csv(DATASET_PATH, index=False)
    _write_metadata(bundle.metadata)
    return bundle


def _inspect_csv_type(file_path: Path) -> str:
    try:
        columns = _read_csv_with_fallback(file_path, nrows=0).columns
    except Exception:
        return "unknown"

    normalized_columns = {_normalize_column(column_name) for column_name in columns}
    if SMART_METER_HEADERS.issubset(normalized_columns):
        return "smart_meter"
    if ACORN_REFERENCE_HEADERS.issubset(normalized_columns):
        return "acorn_reference"
    if {"timestamp", "zone", "energydemand"}.issubset(normalized_columns):
        return "prepared_city"
    return "unknown"


def _discover_input_files() -> tuple[Path | None, Path | None]:
    acorn_reference_path: Path | None = None
    seen: set[Path] = set()

    for directory in RAW_DATA_DIRECTORIES:
        if not directory.exists():
            continue
        for candidate in sorted(directory.glob("*.csv")):
            resolved = candidate.resolve()
            if resolved == DATASET_PATH.resolve() or resolved in seen:
                continue
            seen.add(resolved)
            csv_type = _inspect_csv_type(candidate)
            if csv_type == "smart_meter":
                return candidate, acorn_reference_path
            if csv_type == "acorn_reference" and acorn_reference_path is None:
                acorn_reference_path = candidate

    return None, acorn_reference_path


def _cached_bundle_matches(metadata: DatasetMetadata, smart_meter_path: Path | None, acorn_reference_path: Path | None) -> bool:
    if smart_meter_path is not None:
        source_mtime = round(smart_meter_path.stat().st_mtime, 3)
        return metadata.signature == _dataset_signature(
            "london_smart_meter",
            str(smart_meter_path.resolve()),
            source_mtime,
        )

    if metadata.source_type == "synthetic_fallback":
        if acorn_reference_path is None:
            return metadata.signature == _dataset_signature("synthetic_fallback", "synthetic://generated", None)
        source_mtime = round(acorn_reference_path.stat().st_mtime, 3)
        return metadata.signature == _dataset_signature(
            "synthetic_fallback",
            str(acorn_reference_path.resolve()),
            source_mtime,
        )

    return metadata.source_type == "prepared_city_dataset"


def _assign_zones(household_ids: pd.Series) -> np.ndarray:
    buckets = (hash_pandas_object(household_ids.astype(str), index=False).to_numpy(dtype=np.uint64) % 100).astype(int)
    zones = np.empty(len(household_ids), dtype=object)
    zones[buckets < 40] = "Residential"
    zones[(buckets >= 40) & (buckets < 60)] = "Commercial"
    zones[(buckets >= 60) & (buckets < 80)] = "Industrial"
    zones[(buckets >= 80) & (buckets < 90)] = "IT Corridor"
    zones[buckets >= 90] = "EV Charging Zone"
    return zones


def _simulate_weather(timestamps: pd.Series, zones: pd.Series) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    hours = timestamps.dt.hour.to_numpy()
    day_of_year = timestamps.dt.dayofyear.to_numpy()
    zone_temp = zones.map(ZONE_TEMP_BIAS).to_numpy(dtype=float)
    zone_humidity = zones.map(ZONE_HUMIDITY_BIAS).to_numpy(dtype=float)

    temperature = (
        24
        + 5.6 * np.sin((hours - 14) / 24 * 2 * math.pi)
        + 2.7 * np.sin(day_of_year / 365 * 2 * math.pi)
        + zone_temp
        + rng.normal(0, 1.1, len(timestamps))
    )
    humidity = (
        59
        - 7.5 * np.sin((hours - 14) / 24 * 2 * math.pi)
        + 5.8 * np.cos(day_of_year / 365 * 2 * math.pi)
        + zone_humidity
        + rng.normal(0, 2.4, len(timestamps))
    )

    return pd.DataFrame(
        {
            "temperature": np.round(np.clip(temperature, 15, 35), 2),
            "humidity": np.round(np.clip(humidity, 40, 80), 2),
        }
    )


def _sector_profile(zones: pd.Series, hours: pd.Series, day_of_week: pd.Series) -> np.ndarray:
    hour_values = hours.to_numpy(dtype=float)
    weekend = day_of_week.to_numpy(dtype=int) >= 5
    zone_values = zones.to_numpy(dtype=object)
    profile = np.ones(len(zones), dtype=float)

    residential = 0.96 + 0.2 * np.exp(-((hour_values - 7) ** 2) / 12) + 0.34 * np.exp(-((hour_values - 20) ** 2) / 8)
    residential += np.where(weekend, 0.08, 0.0)

    commercial = 0.94 + 0.28 * np.exp(-((hour_values - 13) ** 2) / 14)
    commercial -= np.where(weekend, 0.12, 0.0)

    industrial = 1.02 + 0.31 * np.exp(-((hour_values - 13) ** 2) / 12)
    industrial -= np.where(weekend, 0.18, 0.0)

    it_corridor = 0.98 + 0.24 * np.exp(-((hour_values - 15) ** 2) / 18)
    it_corridor -= np.where(weekend, 0.08, 0.0)

    ev_zone = 0.86 + 0.42 * np.exp(-((hour_values - 21) ** 2) / 10) + 0.12 * np.exp(-((hour_values - 9) ** 2) / 14)

    profile[zone_values == "Residential"] = residential[zone_values == "Residential"]
    profile[zone_values == "Commercial"] = commercial[zone_values == "Commercial"]
    profile[zone_values == "Industrial"] = industrial[zone_values == "Industrial"]
    profile[zone_values == "IT Corridor"] = it_corridor[zone_values == "IT Corridor"]
    profile[zone_values == "EV Charging Zone"] = ev_zone[zone_values == "EV Charging Zone"]

    return profile


def _renewable_generation(hours: pd.Series) -> tuple[np.ndarray, np.ndarray]:
    hour_values = hours.to_numpy(dtype=float)
    solar = np.maximum(0, 72 * np.sin(np.maximum(hour_values - 6, 0) / 12 * math.pi))
    wind = 18 + 7 * np.cos((hour_values + 2) / 24 * 2 * math.pi)
    return np.round(solar, 2), np.round(wind, 2)


def transform_london_smart_meter_dataset(source_path: Path) -> DatasetBundle:
    raw = _read_csv_with_fallback(source_path, low_memory=False)
    raw_rows = int(len(raw))

    column_mapping: dict[str, str] = {}
    for column_name in raw.columns:
        normalized = _normalize_column(column_name)
        if normalized == "lclid":
            column_mapping[column_name] = "household_id"
        elif normalized == "tstp":
            column_mapping[column_name] = "timestamp"
        elif normalized == "energykwhhh":
            column_mapping[column_name] = "energy"

    working = raw[list(column_mapping)].rename(columns=column_mapping)
    working["household_id"] = working["household_id"].astype(str).str.strip()
    working["timestamp"] = pd.to_datetime(working["timestamp"], errors="coerce")
    working["energy"] = pd.to_numeric(working["energy"], errors="coerce")
    working = working.dropna(subset=["household_id", "timestamp", "energy"])
    working = working[working["energy"] >= 0].copy()

    working["zone"] = _assign_zones(working["household_id"])
    working["timestamp"] = working["timestamp"].dt.floor("h")
    household_count = int(working["household_id"].nunique())

    aggregated = (
        working.groupby(["timestamp", "zone"], as_index=False)
        .agg(raw_energy_kwh=("energy", "sum"), household_count=("household_id", "nunique"))
        .sort_values(["timestamp", "zone"])
    )

    all_timestamps = pd.date_range(aggregated["timestamp"].min(), aggregated["timestamp"].max(), freq="h")
    complete = pd.MultiIndex.from_product([all_timestamps, ZONES], names=["timestamp", "zone"]).to_frame(index=False)
    aggregated = complete.merge(aggregated, on=["timestamp", "zone"], how="left")
    aggregated["raw_energy_kwh"] = aggregated.groupby("zone")["raw_energy_kwh"].transform(lambda series: series.fillna(series.median() if series.notna().any() else 0.0))
    aggregated["raw_energy_kwh"] = aggregated["raw_energy_kwh"].fillna(0.0)
    aggregated["household_count"] = aggregated.groupby("zone")["household_count"].transform(lambda series: series.fillna(series.max() if series.notna().any() else 0.0))
    aggregated["household_count"] = aggregated["household_count"].fillna(max(household_count // len(ZONES), 1))

    aggregated["hour"] = aggregated["timestamp"].dt.hour
    aggregated["day_of_week"] = aggregated["timestamp"].dt.dayofweek

    weather = _simulate_weather(aggregated["timestamp"], aggregated["zone"])
    aggregated["temperature"] = weather["temperature"]
    aggregated["humidity"] = weather["humidity"]

    weighted_energy = (
        aggregated["raw_energy_kwh"].to_numpy(dtype=float)
        * aggregated["zone"].map(ZONE_LOAD_FACTORS).to_numpy(dtype=float)
        * _sector_profile(aggregated["zone"], aggregated["hour"], aggregated["day_of_week"])
    )

    city_total = pd.Series(weighted_energy).groupby(aggregated["timestamp"]).transform("sum")
    reference_peak = float(np.percentile(city_total, 95)) if len(city_total) else 1.0
    scale_factor = 420.0 / max(reference_peak, 1.0)
    aggregated["energy_demand"] = np.round(np.maximum(weighted_energy * scale_factor, 8.0), 2)

    solar_generation, wind_generation = _renewable_generation(aggregated["hour"])
    aggregated["solar_generation"] = solar_generation
    aggregated["wind_generation"] = wind_generation

    frame = prepare_dataset(
        aggregated[
            [
                "timestamp",
                "temperature",
                "humidity",
                "zone",
                "energy_demand",
                "solar_generation",
                "wind_generation",
            ]
        ]
    )

    source_mtime = round(source_path.stat().st_mtime, 3)
    metadata = DatasetMetadata(
        source_type="london_smart_meter",
        label="London Smart Meter dataset",
        source_path=str(source_path.resolve()),
        note="Households were deterministically assigned to smart-city zones, weather features were simulated, and half-hour readings were aggregated to hourly zone demand.",
        source_rows=raw_rows,
        prepared_rows=int(len(frame)),
        households=household_count,
        source_mtime=source_mtime,
        signature=_dataset_signature("london_smart_meter", str(source_path.resolve()), source_mtime),
    )
    return DatasetBundle(frame=frame, metadata=metadata)


def generate_synthetic_dataset(days: int = 120) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    end = pd.Timestamp.now().floor("h")
    timestamps = pd.date_range(end=end, periods=days * 24, freq="h")

    zone_factors = {
        "Residential": 1.05,
        "Industrial": 1.35,
        "Commercial": 1.15,
        "IT Corridor": 1.2,
        "EV Charging Zone": 0.95,
    }

    rows: list[dict[str, float | str | pd.Timestamp]] = []
    for timestamp in timestamps:
        base_temp = (
            29
            + 4.6 * math.sin((timestamp.hour - 13) / 24 * 2 * math.pi)
            + 1.8 * math.sin(timestamp.dayofyear / 365 * 2 * math.pi)
        )
        base_humidity = (
            58
            + 12 * math.cos((timestamp.hour - 5) / 24 * 2 * math.pi)
            + rng.normal(0, 2.2)
        )
        solar_generation = max(0, 78 * math.sin(max(timestamp.hour - 6, 0) / 12 * math.pi))
        wind_generation = 16 + 8 * math.sin((timestamp.hour + 3) / 24 * 2 * math.pi)

        for zone in ZONES:
            zone_factor = zone_factors[zone]
            hour = timestamp.hour
            is_weekend = timestamp.dayofweek >= 5

            if zone == "Residential":
                hour_pattern = 12 * math.exp(-((hour - 8) ** 2) / 20) + 18 * math.exp(-((hour - 20) ** 2) / 16)
            elif zone == "Industrial":
                hour_pattern = 24 * math.exp(-((hour - 14) ** 2) / 18)
            elif zone == "Commercial":
                hour_pattern = 19 * math.exp(-((hour - 13) ** 2) / 20)
            elif zone == "IT Corridor":
                hour_pattern = 22 * math.exp(-((hour - 16) ** 2) / 28)
            else:
                hour_pattern = 10 * math.exp(-((hour - 10) ** 2) / 18) + 16 * math.exp(-((hour - 21) ** 2) / 10)

            weekend_adjustment = -7 if is_weekend and zone in {"Industrial", "Commercial"} else 3
            temperature = base_temp + rng.normal(0, 1.6) + zone_factor
            humidity = base_humidity + rng.normal(0, 2.7)
            renewable_offset = 0.14 * solar_generation + 0.08 * wind_generation
            noise = rng.normal(0, 2.4)

            demand = (
                42 * zone_factor
                + hour_pattern
                + max(temperature - 24, 0) * 1.85
                + humidity * 0.11
                + weekend_adjustment
                - renewable_offset
                + noise
            )

            rows.append(
                {
                    "timestamp": timestamp,
                    "temperature": round(temperature, 2),
                    "humidity": round(float(np.clip(humidity, 28, 92)), 2),
                    "zone": zone,
                    "energy_demand": round(max(demand, 18), 2),
                    "solar_generation": round(solar_generation + rng.normal(0, 2.1), 2),
                    "wind_generation": round(wind_generation + rng.normal(0, 1.8), 2),
                }
            )

    frame = pd.DataFrame(rows)
    frame.loc[frame.sample(frac=0.01, random_state=7).index, "humidity"] = np.nan
    frame.loc[frame.sample(frac=0.01, random_state=21).index, "temperature"] = np.nan
    return frame


def prepare_dataset(frame: pd.DataFrame) -> pd.DataFrame:
    working = frame.copy()
    required_columns = {"timestamp", "temperature", "humidity", "zone", "energy_demand"}
    missing_columns = required_columns.difference(working.columns)
    if missing_columns:
        raise ValueError(f"Dataset is missing required columns: {sorted(missing_columns)}")

    working["timestamp"] = pd.to_datetime(working["timestamp"], errors="coerce")
    working["zone"] = working["zone"].astype(str)
    working["temperature"] = pd.to_numeric(working["temperature"], errors="coerce")
    working["humidity"] = pd.to_numeric(working["humidity"], errors="coerce")
    working["energy_demand"] = pd.to_numeric(working["energy_demand"], errors="coerce")

    if "solar_generation" in working.columns:
        working["solar_generation"] = pd.to_numeric(working["solar_generation"], errors="coerce")
    if "wind_generation" in working.columns:
        working["wind_generation"] = pd.to_numeric(working["wind_generation"], errors="coerce")

    working = working.dropna(subset=["timestamp", "zone", "energy_demand"])
    working["temperature"] = working.groupby("zone")["temperature"].transform(lambda series: series.fillna(series.median()))
    working["humidity"] = working.groupby("zone")["humidity"].transform(lambda series: series.fillna(series.median()))
    working["temperature"] = working["temperature"].fillna(working["temperature"].median())
    working["humidity"] = working["humidity"].fillna(working["humidity"].median())
    working["hour"] = working["timestamp"].dt.hour
    working["day_of_week"] = working["timestamp"].dt.dayofweek
    working["date"] = working["timestamp"].dt.date

    return working.sort_values("timestamp").reset_index(drop=True)


def _build_synthetic_bundle(acorn_reference_path: Path | None = None) -> DatasetBundle:
    frame = prepare_dataset(generate_synthetic_dataset())
    source_path = "synthetic://generated"
    source_mtime: float | None = None
    note = None

    if acorn_reference_path is not None:
        source_path = str(acorn_reference_path.resolve())
        source_mtime = round(acorn_reference_path.stat().st_mtime, 3)
        note = (
            f"Detected {acorn_reference_path.name}, but it is an ACORN reference table rather than the smart-meter dataset "
            "with LCLid, tstp, and energy(kWh/hh). Generated a synthetic city-demand dataset instead."
        )

    metadata = DatasetMetadata(
        source_type="synthetic_fallback",
        label="Synthetic city demand dataset",
        source_path=source_path,
        note=note,
        source_rows=None,
        prepared_rows=int(len(frame)),
        households=None,
        source_mtime=source_mtime,
        signature=_dataset_signature("synthetic_fallback", source_path, source_mtime),
    )
    return DatasetBundle(frame=frame, metadata=metadata)


def load_or_create_dataset(*, force_rebuild: bool = False) -> DatasetBundle:
    DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    smart_meter_path, acorn_reference_path = _discover_input_files()

    if DATASET_PATH.exists() and DATASET_METADATA_PATH.exists() and not force_rebuild:
        metadata = _read_metadata()
        if metadata is not None and _cached_bundle_matches(metadata, smart_meter_path, acorn_reference_path):
            return DatasetBundle(frame=_read_prepared_dataset(), metadata=metadata)

    if smart_meter_path is not None:
        return _persist_bundle(transform_london_smart_meter_dataset(smart_meter_path))

    if acorn_reference_path is not None:
        return _persist_bundle(_build_synthetic_bundle(acorn_reference_path))

    if DATASET_PATH.exists() and not force_rebuild:
        try:
            frame = _read_prepared_dataset()
            source_mtime = round(DATASET_PATH.stat().st_mtime, 3)
            metadata = DatasetMetadata(
                source_type="prepared_city_dataset",
                label="Prepared city dataset",
                source_path=str(DATASET_PATH.resolve()),
                note="Loaded a pre-aggregated city-demand dataset from backend/data.",
                source_rows=None,
                prepared_rows=int(len(frame)),
                households=None,
                source_mtime=source_mtime,
                signature=_dataset_signature("prepared_city_dataset", str(DATASET_PATH.resolve()), source_mtime),
            )
            _write_metadata(metadata)
            return DatasetBundle(frame=frame, metadata=metadata)
        except Exception:
            pass

    return _persist_bundle(_build_synthetic_bundle())

