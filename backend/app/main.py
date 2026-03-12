from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import APP_NAME, APP_VERSION
from app.schemas import (
    AssistantRequest,
    AssistantResponse,
    ForecastResponse,
    HealthResponse,
    OverviewResponse,
    PredictionRequest,
    PredictionResponse,
    ZonesResponse,
)
from app.services.forecast_service import ForecastService
from app.services.insight_service import answer_question
from app.services.model_service import model_service
from app.services.storage import init_db, save_assistant_message, save_prediction


forecast_service = ForecastService(model_service)


def _cors_origins() -> list[str]:
    defaults = ["http://localhost:3000", "http://127.0.0.1:3000"]
    extra = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
    return [*defaults, *extra]


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    model_service.ensure_ready()
    yield


app = FastAPI(title=APP_NAME, version=APP_VERSION, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    metrics = model_service.metrics()
    return HealthResponse(
        status="ok",
        model_ready=True,
        rows=int(metrics["rows"]),
        data_source=model_service.data_source(),
    )


@app.get("/overview", response_model=OverviewResponse)
def overview() -> OverviewResponse:
    payload = forecast_service.build_overview()
    return OverviewResponse(**payload)


@app.get("/zones", response_model=ZonesResponse)
def zones() -> ZonesResponse:
    zone_snapshot, anomaly = forecast_service.build_zone_snapshot()
    return ZonesResponse(zones=zone_snapshot, anomaly=anomaly)


@app.get("/forecast", response_model=ForecastResponse)
def forecast() -> ForecastResponse:
    payload = forecast_service.build_city_forecast()
    return ForecastResponse(**payload)


@app.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    payload = forecast_service.prediction_payload(
        hour=request.hour,
        temperature=request.temperature,
        humidity=request.humidity,
        zone=request.zone,
    )
    save_prediction(
        hour=request.hour,
        temperature=request.temperature,
        humidity=request.humidity,
        zone=request.zone,
        predicted_demand=float(payload["predicted_demand"]),
    )
    return PredictionResponse(**payload)


@app.post("/assistant", response_model=AssistantResponse)
def assistant(request: AssistantRequest) -> AssistantResponse:
    overview = forecast_service.build_overview()
    forecasts = forecast_service.build_city_forecast()
    suggestions = forecast_service.prediction_payload(
        hour=12,
        temperature=31,
        humidity=56,
        zone="Industrial",
    )["suggestions"]
    top_zone = overview["zone_ranking"][0]["zone"]
    peak_time = overview["metrics"]["peak_demand_time"]
    total_demand = overview["metrics"]["total_demand"]
    next_day_max = max(point["demand"] for point in forecasts["next_24_hours"])

    answer, hints = answer_question(
        question=request.question,
        peak_time=peak_time,
        top_zone=top_zone,
        total_demand=total_demand,
        suggestions=suggestions,
        next_day_max=next_day_max,
    )
    save_assistant_message(question=request.question, answer=answer)
    return AssistantResponse(answer=answer, hints=hints)
