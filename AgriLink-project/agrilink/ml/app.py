"""Read-only forecasting API. The service never connects to MongoDB."""
import json
from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path
from threading import Lock
from typing import Annotated

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field, FiniteFloat, StringConstraints

from ml.data import (HORIZON, WINDOW, as_price, crop_key, market_key, sequence_features,
                     tree_features, with_horizons)

from ml.intervals import price_bounds

ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
Identifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
PositivePrice = Annotated[FiniteFloat, Field(gt=0)]


class Observation(BaseModel):
    date: date
    modalPrice: PositivePrice
    source: str


class ForecastRequest(BaseModel):
    mandi: Identifier
    commodity: Identifier
    series: list[Observation] | None = Field(default=None, max_length=60)


def live_window(series):
    tail = series[-WINDOW:]
    if len(tail) < WINDOW or tail[-1].source != "agmarknet":
        raise HTTPException(422, "The model requires a contiguous 30-day price window ending on a real price")
    filled = 0
    for index, row in enumerate(tail):
        if index and row.date - tail[index - 1].date != timedelta(days=1):
            raise HTTPException(422, "The 30-day window contains a gap")
        filled = filled + 1 if row.source == "interpolated" else 0
        if filled > 2 or row.source not in ("agmarknet", "interpolated"):
            raise HTTPException(422, "The 30-day window needs real days and at most two consecutive filled days")
    return tail[-1].date, [row.modalPrice for row in tail]


class ForecastEngine:
    def __init__(self, directory):
        import tensorflow as tf
        import xgboost as xgb

        manifest_file = directory / "manifest.json"
        if not manifest_file.exists():
            raise RuntimeError("Train models with python -m ml.train before starting the service")
        self.manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
        model_dir = directory / self.manifest["model_dir"]
        self.models = {}
        for crop in self.manifest["markets"]:
            tree = xgb.Booster(params={"nthread": 1})
            tree.load_model(model_dir / f"{crop}.json")
            recurrent = tf.keras.models.load_model(model_dir / f"{crop}.keras", compile=False)
            inference = tf.function(recurrent, input_signature=[tf.TensorSpec((1, WINDOW, 1), tf.float32)])
            inference(tf.zeros((1, WINDOW, 1)))
            self.models[crop] = tree, inference, Lock()

    def model_info(self):
        metadata = self.manifest
        selected = metadata["selected"]

        def metrics(row):
            return {"mape": row[selected]["mape"], "mae": row[selected]["mae"],
                    "naiveMape": row["naive"]["mape"]}

        return {
            "name": metadata["name"], "version": metadata["version"], "horizonDays": HORIZON,
            **metrics(metadata["overall"]),
            "byCommodity": [{"commodity": key, "nameEn": key.title(), **metrics(row)}
                            for key, row in metadata["by_crop"].items()],
            "lastRunAt": metadata["trained_at"],
        }

    def forecast(self, request):
        crop, market = crop_key(request.commodity), market_key(request.mandi)
        metadata = self.manifest
        item = metadata["markets"].get(crop, {}).get(market)
        if item is None:
            raise HTTPException(404, "No trained model covers this mandi and commodity")
        if request.series is not None:
            anchor_date, prices = live_window(request.series)
        elif item["latest"]:
            anchor_date = date.fromisoformat(item["latest"]["date"])
            prices = item["latest"]["prices"]
        else:
            raise HTTPException(422, "The saved series has fewer than 30 consecutive usable days")

        window = np.asarray([prices], dtype=np.float64)
        centers = [item["center"]]
        features = tree_features(window, pd.DatetimeIndex([anchor_date]), [item["id"]], centers)
        tree, recurrent, lock = self.models[crop]
        with lock:
            tree_change = tree.inplace_predict(
                with_horizons(features), iteration_range=(0, tree.best_iteration + 1)
            )
            recurrent_change = recurrent(sequence_features(window, centers)).numpy()[0]
        changes = metadata["shrink"] * (.6 * tree_change + .4 * recurrent_change)
        points = as_price(prices[-1], changes)
        calibration = metadata.get("band_calibration")
        offsets = calibration["offsets_by_crop"][crop] if calibration else [
            (-width, width) for width in metadata["bands"][crop]
        ]
        days = []
        for h, (point, limits) in enumerate(zip(points, offsets)):
            lo, hi = price_bounds(int(point), prices[-1], limits)
            days.append({
                "date": anchor_date + timedelta(days=h + 1),
                "modal": int(point), "lo": lo, "hi": hi,
            })
        row = metadata["by_crop"][crop]
        version = metadata["version"]
        return {"days": days, "modelVersion": version, "metrics": {
            "mape": row[metadata["selected"]]["mape"], "naiveMape": row["naive"]["mape"],
            "mae": row[metadata["selected"]]["mae"], "version": version,
        }}


def create_app(load_engine=lambda: ForecastEngine(ARTIFACTS)):
    @asynccontextmanager
    async def lifespan(app):
        app.state.engine = load_engine()
        yield

    api = FastAPI(title="AgriLink Forecasting", lifespan=lifespan)

    @api.get("/health")
    def health(request: Request):
        return {"ok": True, "model": request.app.state.engine.model_info()}

    @api.post("/forecast")
    def forecast(payload: ForecastRequest, request: Request):
        return request.app.state.engine.forecast(payload)

    return api


app = create_app()
