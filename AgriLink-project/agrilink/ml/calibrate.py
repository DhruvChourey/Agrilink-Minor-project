"""Calibrate and evaluate the saved models without fitting them."""
import json
from datetime import timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile

from ml.train import HORIZON, TEST_END, TEST_START, VAL_START, WINDOW, clean_prices, examples, pd, np
from ml.app import ARTIFACTS, ForecastEngine, ForecastRequest, Observation
from ml.intervals import residual_quantiles


def replay(engine, crop, frame, id_to_market, real_days):
    forecasts = []
    for row in frame.itertuples(index=False):
        market = id_to_market[row.market]
        anchor = row.date.date()
        dates = [anchor - timedelta(days=WINDOW - 1 - i) for i in range(WINDOW)]
        observations = [
            Observation(date=day, modalPrice=price,
                        source="agmarknet" if day in real_days[market] else "interpolated")
            for day, price in zip(dates, row.window)
        ]
        result = engine.forecast(ForecastRequest(mandi=market, commodity=crop, series=observations))
        forecasts.append([[day["modal"], day["lo"], day["hi"]] for day in result["days"]])
    return np.asarray(forecasts)


def windows_for(frame, start, end):
    return frame[(frame.date + timedelta(days=1) >= start)
                 & (frame.date + timedelta(days=HORIZON) <= end)]


def count(covered, total):
    return {"covered": int(covered), "total": int(total), "fraction": float(covered / total)}


def write_json(path, data):
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as file:
        json.dump(data, file, indent=2, allow_nan=False)
        file.write("\n")
    Path(file.name).replace(path)


def main():
    engine = ForecastEngine(ARTIFACTS)
    metadata = engine.manifest
    metadata.pop("band_calibration", None)
    raw = pd.read_csv(Path(__file__).resolve().parents[1] / "backend/data/agmarknet_history_long.csv")
    runs, medians = clean_prices(raw[pd.to_datetime(raw.date) <= TEST_END], fit_before=VAL_START)
    calibration = {
        "method": "split_conformal_signed_relative_residuals",
        "relative_error": "(actual_modal - point_forecast) / last_known_price",
        "quantiles": [.1, .9],
        "rank_rule": "one-based floor((n+1)*0.1) and ceil((n+1)*0.9)",
        "validation_dates": metadata["validation_dates"],
        "offsets_by_crop": {}, "validation_counts_by_crop": {},
    }
    coverage = {"test_dates": metadata["test_dates"], "by_crop": {}, "by_crop_and_horizon": {}}
    horizons = np.zeros((2, HORIZON), dtype=int)
    old_totals = np.zeros(2, dtype=int)

    for crop, markets in metadata["markets"].items():
        histories = {market: runs[crop, market] for market in markets}
        market_ids = {market: entry["id"] for market, entry in markets.items()}
        id_to_market = {index: market for market, index in market_ids.items()}
        real_days = {market: {day.date() for block in blocks for day in block.index[block.real]}
                     for market, blocks in histories.items()}
        frame = examples(histories, medians.loc[crop], market_ids)

        valid = windows_for(frame, VAL_START, TEST_START - timedelta(days=1))
        points = replay(engine, crop, valid, id_to_market, real_days)[:, :, 0]
        real = np.stack(valid.real)
        actual = np.stack(valid.future)
        anchors = np.stack(valid.window)[:, -1:]
        residuals = (actual - points) / anchors
        calibration["offsets_by_crop"][crop] = [
            residual_quantiles(residuals[real[:, h], h]) for h in range(HORIZON)
        ]
        calibration["validation_counts_by_crop"][crop] = real.sum(axis=0).tolist()
        assert int(real.sum()) == metadata["coverage"][crop]["validation_real_targets"]

        test = windows_for(frame, TEST_START, TEST_END)
        old = replay(engine, crop, test, id_to_market, real_days)
        metadata["band_calibration"] = calibration
        new = replay(engine, crop, test, id_to_market, real_days)
        del metadata["band_calibration"]
        np.testing.assert_array_equal(old[:, :, 0], new[:, :, 0])
        real = np.stack(test.real)
        actual = np.stack(test.future)
        hit = real & (actual >= new[:, :, 1]) & (actual <= new[:, :, 2])
        old_hit = real & (actual >= old[:, :, 1]) & (actual <= old[:, :, 2])
        totals = np.stack((hit.sum(axis=0), real.sum(axis=0)))
        assert int(real.sum()) == metadata["coverage"][crop]["test_real_targets"]
        horizons += totals
        old_totals += [old_hit.sum(), real.sum()]
        coverage["by_crop"][crop] = count(*totals.sum(axis=1))
        coverage["by_crop_and_horizon"][crop] = {
            str(h + 1): count(*column) for h, column in enumerate(totals.T)
        }
        print(crop, coverage["by_crop"][crop], flush=True)

    coverage["by_horizon"] = {str(h + 1): count(*column) for h, column in enumerate(horizons.T)}
    coverage["overall"] = count(*horizons.sum(axis=1))
    coverage["previous_symmetric_overall"] = count(*old_totals)
    metrics_path = Path(__file__).with_name("metrics.json")
    metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
    if (metrics["version"], metrics["trained_at"]) != (metadata["version"], metadata["trained_at"]):
        raise ValueError("Point forecast metrics and serving artifacts are from different model runs")
    write_json(ARTIFACTS / "manifest.json", {**metadata, "band_calibration": calibration})
    write_json(metrics_path, {**metrics, "band_calibration": calibration, "band_coverage": coverage})
    print(json.dumps(coverage["overall"]), flush=True)


if __name__ == "__main__":
    main()
