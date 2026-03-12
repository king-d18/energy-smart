from typing import Literal

from pydantic import BaseModel, Field


class DataSourceInfo(BaseModel):
    source_type: str
    label: str
    source_path: str
    note: str | None
    source_rows: int | None
    prepared_rows: int
    households: int | None


class PredictionRequest(BaseModel):
    hour: int = Field(..., ge=0, le=23)
    temperature: float = Field(..., ge=-20, le=60)
    humidity: float = Field(..., ge=0, le=100)
    zone: str


class RenewableContribution(BaseModel):
    solar: float
    wind: float
    grid: float


class PredictionResponse(BaseModel):
    predicted_demand: float
    warning: str | None
    suggestions: list[str]
    renewable_contribution: RenewableContribution
    anomaly: str | None
    zone_status: Literal["low", "medium", "high"]


class ForecastPoint(BaseModel):
    label: str
    demand: float


class ZoneDemand(BaseModel):
    zone: str
    demand: float
    temperature: float
    humidity: float
    efficiency: float
    status: Literal["low", "medium", "high"]
    lat: float
    lng: float
    trend: float


class ZoneDemandSummary(BaseModel):
    zone: str
    demand: float


class ZoneForecast(BaseModel):
    zone: str
    predicted_demand: float
    status: Literal["low", "medium", "high"]
    peak_window: str
    renewable_share: float


class ZonesResponse(BaseModel):
    zones: list[ZoneDemand]
    anomaly: str | None


class OverviewMetrics(BaseModel):
    total_demand: float
    peak_demand_time: str
    active_zones: int
    efficiency_score: float
    mae: float
    rmse: float


class OverviewResponse(BaseModel):
    metrics: OverviewMetrics
    data_source: DataSourceInfo
    hourly_consumption: list[ForecastPoint]
    zone_comparison: list[ZoneDemandSummary]
    zone_ranking: list[ZoneDemandSummary]


class ForecastResponse(BaseModel):
    next_24_hours: list[ForecastPoint]
    next_7_days: list[ForecastPoint]
    zone_forecast: list[ZoneForecast]


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=500)


class AssistantResponse(BaseModel):
    answer: str
    hints: list[str]


class HealthResponse(BaseModel):
    status: str
    model_ready: bool
    rows: int
    data_source: DataSourceInfo
