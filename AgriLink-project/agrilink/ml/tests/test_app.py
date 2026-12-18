from threading import Lock
from types import SimpleNamespace

import numpy as np
from fastapi.testclient import TestClient

from ml.app import ForecastEngine, create_app


def test_health_and_forecast_with_validation_and_live_window():
    engine = ForecastEngine.__new__(ForecastEngine)
    metrics = {"ensemble": {"mape": 4., "mae": 125.}, "naive": {"mape": 5.}}
    engine.manifest = {
        "name": "XGBoost + LSTM ensemble", "version": "xgb-lstm-v1",
        "selected": "ensemble", "shrink": 1., "trained_at": "2026-12-18T00:00:00Z",
        "markets": {"soybean": {"indore": {"id": 0, "center": 1000.,
            "latest": {"date": "2026-12-16", "prices": [1000.] * 30}}}},
        "by_crop": {"soybean": metrics}, "overall": metrics, "bands": {"soybean": [.1] * 7},
    }
    tree = SimpleNamespace(best_iteration=0, inplace_predict=lambda rows, **_: np.full(len(rows), .1))
    engine.models = {"soybean": (tree, lambda rows: SimpleNamespace(numpy=lambda: np.zeros((1, 7))), Lock())}
    with TestClient(create_app(lambda: engine)) as client:
        assert client.get("/health").json()["model"]["mape"] == 4.
        payload = {"mandi": " Indore APMC(F&V) ", "commodity": "Soyabean"}
        response = client.post("/forecast", json=payload)
        assert response.status_code == 200
        body = response.json()
        assert len(body["days"]) == 7
        assert body["days"][0] == {"date": "2026-12-17", "modal": 1060, "lo": 960, "hi": 1160}
        assert body["days"][-1]["date"] == "2026-12-23"
        assert body["metrics"] == {"mape": 4., "naiveMape": 5., "mae": 125., "version": "xgb-lstm-v1"}
        assert client.post("/forecast", json={**payload, "mandi": "Missing"}).status_code == 404
        assert client.post("/forecast", json={**payload, "series": []}).status_code == 422
        assert client.post("/forecast", json={"mandi": "Indore"}).status_code == 422

        engine.manifest["band_calibration"] = {
            "offsets_by_crop": {"soybean": [[-.125, .25], [.125, .25]] + [[-.125, .25]] * 5},
        }
        calibrated = client.post("/forecast", json=payload).json()["days"]
        assert [day["modal"] for day in calibrated] == [day["modal"] for day in body["days"]]
        assert calibrated[0] == {"date": "2026-12-17", "modal": 1060, "lo": 935, "hi": 1310}
        assert calibrated[1] == {"date": "2026-12-18", "modal": 1060, "lo": 1185, "hi": 1310}


        series = [{"date": f"2026-11-{day:02}", "modalPrice": 2000, "source": "agmarknet"}
                  for day in range(1, 31)]
        live = client.post("/forecast", json={**payload, "series": series})
        assert live.json()["days"][0]["date"] == "2026-12-01"
        assert live.json()["days"][0]["modal"] == 2120
        series[1]["date"] = series[0]["date"]
        assert client.post("/forecast", json={**payload, "series": series}).status_code == 422
