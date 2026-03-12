from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime
from typing import Any

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor

from app.config import METRICS_PATH, MODEL_PATH
from app.services.data_loader import DatasetBundle, load_or_create_dataset


FEATURE_COLUMNS = ["hour", "temperature", "humidity", "day_of_week", "zone"]
TARGET_COLUMN = "energy_demand"
PUBLIC_METADATA_FIELDS = {
    "source_type",
    "label",
    "source_path",
    "note",
    "source_rows",
    "prepared_rows",
    "households",
}


@dataclass
class ModelArtifacts:
    pipeline: Pipeline
    metrics: dict[str, Any]
    dataset: pd.DataFrame
    metadata: dict[str, Any]


class EnergyModelService:
    def __init__(self) -> None:
        self._artifacts: ModelArtifacts | None = None

    def _load_bundle(self) -> DatasetBundle:
        return load_or_create_dataset()

    def _metrics_match_bundle(self, metrics: dict[str, Any], bundle: DatasetBundle) -> bool:
        dataset_meta = metrics.get("dataset", {})
        return dataset_meta.get("signature") == bundle.metadata.signature

    def ensure_ready(self) -> ModelArtifacts:
        if self._artifacts is not None:
            return self._artifacts

        bundle = self._load_bundle()
        if MODEL_PATH.exists() and METRICS_PATH.exists():
            with METRICS_PATH.open("r", encoding="utf-8") as handle:
                metrics = json.load(handle)
            if self._metrics_match_bundle(metrics, bundle):
                pipeline = joblib.load(MODEL_PATH)
                self._artifacts = ModelArtifacts(
                    pipeline=pipeline,
                    metrics=metrics,
                    dataset=bundle.frame,
                    metadata=metrics.get("dataset", {}),
                )
                return self._artifacts

        return self.train(force=True)

    def train(self, force: bool = False) -> ModelArtifacts:
        if self._artifacts is not None and not force:
            return self._artifacts

        bundle = load_or_create_dataset(force_rebuild=force)
        dataset = bundle.frame
        features = dataset[FEATURE_COLUMNS]
        target = dataset[TARGET_COLUMN]

        X_train, X_test, y_train, y_test = train_test_split(
            features,
            target,
            test_size=0.2,
            random_state=42,
            shuffle=True,
        )

        preprocessor = ColumnTransformer(
            transformers=[
                ("numeric", StandardScaler(), ["hour", "temperature", "humidity", "day_of_week"]),
                (
                    "categorical",
                    OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                    ["zone"],
                ),
            ]
        )

        model = XGBRegressor(
            objective="reg:squarederror",
            n_estimators=280,
            learning_rate=0.05,
            max_depth=5,
            min_child_weight=2,
            subsample=0.9,
            colsample_bytree=0.9,
            reg_alpha=0.1,
            reg_lambda=1.0,
            random_state=42,
        )

        pipeline = Pipeline(
            steps=[
                ("preprocessor", preprocessor),
                ("model", model),
            ]
        )
        pipeline.fit(X_train, y_train)

        predictions = pipeline.predict(X_test)
        dataset_metadata = bundle.metadata.__dict__
        metrics = {
            "mae": round(float(mean_absolute_error(y_test, predictions)), 3),
            "rmse": round(float(root_mean_squared_error(y_test, predictions)), 3),
            "trained_at": datetime.utcnow().isoformat() + "Z",
            "rows": int(len(dataset)),
            "dataset": dataset_metadata,
        }

        MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(pipeline, MODEL_PATH)
        with METRICS_PATH.open("w", encoding="utf-8") as handle:
            json.dump(metrics, handle, indent=2)

        self._artifacts = ModelArtifacts(
            pipeline=pipeline,
            metrics=metrics,
            dataset=dataset,
            metadata=dataset_metadata,
        )
        return self._artifacts

    def dataset(self) -> pd.DataFrame:
        return self.ensure_ready().dataset.copy()

    def metrics(self) -> dict[str, Any]:
        return self.ensure_ready().metrics

    def data_source(self) -> dict[str, Any]:
        metadata = self.ensure_ready().metadata
        return {key: metadata.get(key) for key in PUBLIC_METADATA_FIELDS}

    def predict_dataframe(self, frame: pd.DataFrame) -> list[float]:
        artifacts = self.ensure_ready()
        expected = frame.copy()
        if "day_of_week" not in expected.columns:
            expected["day_of_week"] = datetime.now().weekday()
        predictions = artifacts.pipeline.predict(expected[FEATURE_COLUMNS])
        return [round(float(value), 2) for value in predictions]

    def predict_one(self, *, hour: int, temperature: float, humidity: float, zone: str) -> float:
        request_frame = pd.DataFrame(
            [
                {
                    "hour": hour,
                    "temperature": temperature,
                    "humidity": humidity,
                    "day_of_week": datetime.now().weekday(),
                    "zone": zone,
                }
            ]
        )
        return self.predict_dataframe(request_frame)[0]


model_service = EnergyModelService()
