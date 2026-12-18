"""Train on chronological windows and write reproducible evaluation and serving artifacts."""
import os

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_NUM_INTRAOP_THREADS", "2")
os.environ.setdefault("TF_NUM_INTEROP_THREADS", "2")

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import tensorflow as tf
import xgboost as xgb

from ml.data import (CROPS, HORIZON, WINDOW, as_price, baseline, clean_prices,
                     sequence_features, tree_features, with_horizons)

HERE = Path(__file__).resolve().parent
TEST_START = pd.Timestamp("2026-10-17")
TEST_END = pd.Timestamp("2026-12-16")
VAL_START = TEST_START - pd.Timedelta(days=30)
MODELS = ("xgboost", "lstm", "ensemble", "naive", "baseline-v0")
SHRINK = {"ensemble": 1., "ensemble-50pct": .5, "ensemble-25pct": .25}
NAME = {"xgboost": "XGBoost", "lstm": "LSTM", "ensemble": "60/40 ensemble",
        "naive": "Price stays the same", "baseline-v0": "Baseline-v0",
        "ensemble-50pct": "Ensemble, 50% of predicted change",
        "ensemble-25pct": "Ensemble, 25% of predicted change"}


def examples(crop_runs, centers, markets):
    parts = []
    for market, runs in crop_runs.items():
        for run in runs:
            if len(run) < WINDOW + HORIZON:
                continue
            values = np.lib.stride_tricks.sliding_window_view(run.modal.to_numpy(), WINDOW + HORIZON)
            real = np.lib.stride_tricks.sliding_window_view(run.real.to_numpy(), WINDOW + HORIZON)
            anchor_real = real[:, WINDOW - 1]
            dates = run.index[WINDOW - 1:-HORIZON][anchor_real]
            parts.append(pd.DataFrame({
                "date": dates, "market": markets[market], "center": centers[market],
                "window": list(values[anchor_real, :WINDOW]),
                "future": list(values[anchor_real, WINDOW:]),
                "real": list(real[anchor_real, WINDOW:]),
            }))
    return pd.concat(parts, ignore_index=True).sort_values("date", kind="stable")


def split(frame, start, end):
    first = frame.date + pd.Timedelta(days=1)
    last = frame.date + pd.Timedelta(days=HORIZON)
    selected = frame[(first >= start) & (last <= end)]
    windows = np.stack(selected.window)
    future = np.stack(selected.future)
    centers = selected.center.to_numpy()
    anchor = windows[:, -1:]
    return {
        "tree": with_horizons(tree_features(windows, pd.DatetimeIndex(selected.date),
                                            selected.market, centers)),
        "sequence": sequence_features(windows, centers),
        "anchor": anchor, "future": future,
        "target": (future / anchor - 1).astype(np.float32),
        "real": np.stack(selected.real), "baseline": baseline(windows),
    }


def huber_per_step(y_true, y_pred):
    error = tf.abs(y_true - y_pred)
    return tf.where(error <= 1., .5 * tf.square(error), error - .5)


def lstm_model():
    model = tf.keras.Sequential([
        tf.keras.Input(shape=(WINDOW, 1)),
        tf.keras.layers.LSTM(64, return_sequences=True),
        tf.keras.layers.LSTM(32),
        tf.keras.layers.Dense(HORIZON),
    ])
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3), loss=huber_per_step)
    return model


def dataset(group):
    data = tf.data.Dataset.from_tensor_slices((group["sequence"], group["target"], group["real"].astype("float32")))
    options = tf.data.Options()
    options.threading.private_threadpool_size = 2
    return data.batch(128).with_options(options).prefetch(1)


def predict(tree, lstm, group):
    tree_change = tree.inplace_predict(
        group["tree"], iteration_range=(0, tree.best_iteration + 1)
    ).reshape(-1, HORIZON)
    recurrent = lstm.predict(dataset(group).map(lambda x, y, w: x), verbose=0)
    blended = .6 * tree_change + .4 * recurrent
    anchor = group["anchor"]
    return {
        "xgboost": as_price(anchor, tree_change),
        "lstm": as_price(anchor, recurrent),
        "naive": np.broadcast_to(anchor, tree_change.shape),
        "baseline-v0": group["baseline"],
        **{key: as_price(anchor, weight * blended) for key, weight in SHRINK.items()},
    }


def scores(group, predictions):
    real = group["real"]
    actual = group["future"][real]
    return {
        name: (100 * np.abs(values[real] - actual) / actual, np.abs(values[real] - actual))
        for name, values in predictions.items()
    }


def summarize(errors):
    return {key: {"mape": float(percent.mean()), "mae": float(absolute.mean())}
            for key, (percent, absolute) in errors.items()}


def combine(results):
    return summarize({key: tuple(np.concatenate(parts) for parts in zip(*(crop[key] for crop in results.values())))
                      for key in next(iter(results.values()))})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=HERE.parent / "backend/data/agmarknet_history_long.csv")
    parser.add_argument("--epochs", type=int, default=40)
    args = parser.parse_args()
    started = time.perf_counter()
    tf.keras.utils.set_random_seed(42)
    artifact_dir = HERE / "artifacts"
    run_name = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    model_dir = artifact_dir / run_name
    model_dir.mkdir(parents=True)
    raw = pd.read_csv(args.data)
    raw = raw[pd.to_datetime(raw.date) <= TEST_END]
    runs, medians = clean_prices(raw, fit_before=VAL_START)
    info, valid_errors, test_errors = {}, {}, {}
    bands = {}
    for crop in CROPS:
        crop_start = time.perf_counter()
        crop_runs = {market: blocks for (kind, market), blocks in runs.items() if kind == crop}
        coverage = [block.index[block.real] for blocks in crop_runs.values() for block in blocks]
        all_markets = {market: i for i, market in enumerate(sorted(crop_runs))}
        centers = medians.loc[crop]
        frame = examples(crop_runs, centers, all_markets)
        fitted_markets = set(frame.loc[frame.date + pd.Timedelta(days=HORIZON) < VAL_START, "market"])
        frame = frame[frame.market.isin(fitted_markets)]
        fit = split(frame, pd.Timestamp("1900-01-01"), VAL_START - pd.Timedelta(days=1))
        val = split(frame, VAL_START, TEST_START - pd.Timedelta(days=1))
        test = split(frame, TEST_START, TEST_END)
        print(f"{crop}: {len(crop_runs)} retained series, {len(fit['anchor']):,} training windows", flush=True)

        fit_real, val_real = fit["real"].ravel(), val["real"].ravel()
        tree_started = time.perf_counter()
        train_matrix = xgb.DMatrix(fit["tree"][fit_real], label=fit["target"].ravel()[fit_real], nthread=4)
        valid_matrix = xgb.DMatrix(val["tree"][val_real], label=val["target"].ravel()[val_real], nthread=4)
        tree = xgb.train(
            {"eta": .05, "max_depth": 6, "tree_method": "hist", "nthread": 4, "seed": 42,
             "objective": "reg:squarederror"},
            train_matrix, num_boost_round=500, evals=[(valid_matrix, "validation")],
            early_stopping_rounds=25, verbose_eval=False,
        )
        tree_seconds = time.perf_counter() - tree_started
        tree.save_model(model_dir / f"{crop}.json")
        tf.keras.backend.clear_session()
        lstm = lstm_model()
        lstm_started = time.perf_counter()
        history = lstm.fit(dataset(fit), validation_data=dataset(val), epochs=args.epochs, verbose=2, shuffle=False,
                           callbacks=[tf.keras.callbacks.EarlyStopping(patience=5, restore_best_weights=True)])
        lstm_seconds = time.perf_counter() - lstm_started
        lstm.save(model_dir / f"{crop}.keras")
        val_predictions = predict(tree, lstm, val)
        valid_errors[crop] = scores(val, val_predictions)
        test_errors[crop] = scores(test, predict(tree, lstm, test))
        bands[crop] = {
            key: [float(np.quantile((np.abs(prices[:, h] - val["future"][:, h]) /
                                    val["anchor"][:, 0])[val["real"][:, h]], .8))
                  for h in range(HORIZON)]
            for key, prices in val_predictions.items() if key in SHRINK
        }
        info[crop] = {
            "series": len(crop_runs), "trained_series": len(fitted_markets),
            "range": [str(min(d.min() for d in coverage).date()), str(max(d.max() for d in coverage).date())],
            "training_windows": len(fit["anchor"]), "validation_real_targets": int(val["real"].sum()),
            "test_real_targets": int(test["real"].sum()), "xgboost_seconds": round(tree_seconds, 2),
            "lstm_seconds": round(lstm_seconds, 2), "seconds": round(time.perf_counter() - crop_start, 2),
            "best_tree_count": tree.best_iteration + 1, "lstm_epochs": len(history.epoch),
            "markets": {market: {"id": number, "center": float(centers[market]),
                                 "latest": latest_window(crop_runs[market])}
                        for market, number in all_markets.items() if number in fitted_markets},
        }
        print(f"{crop}: completed in {info[crop]['seconds']:.1f}s", flush=True)

    test_all, valid_all = combine(test_errors), combine(valid_errors)
    # Fix the candidate list in advance and choose the deployed weight from validation only.
    selected = min(SHRINK, key=lambda key: valid_all[key]["mape"])
    tried = [*MODELS, *(key for key in SHRINK if key != "ensemble")]
    by_crop = {crop: summarize(errors) for crop, errors in test_errors.items()}
    version = "xgb-lstm-v1" if selected == "ensemble" else f"xgb-lstm-v1-shrink-{int(100 * SHRINK[selected])}"
    metadata = {
        "version": version, "name": "XGBoost + LSTM ensemble", "selected": selected,
        "shrink": SHRINK[selected], "trained_at": datetime.now(timezone.utc).isoformat(),
        "overall": test_all, "validation": valid_all, "by_crop": by_crop,
        "test_dates": [str(TEST_START.date()), str(TEST_END.date())],
        "validation_dates": [str(VAL_START.date()), str((TEST_START - pd.Timedelta(days=1)).date())],
        "data_rows": len(raw), "seconds": round(time.perf_counter() - started, 2),
        "coverage": {crop: {k: v for k, v in item.items() if k != "markets"} for crop, item in info.items()},
    }
    manifest_file = artifact_dir / f"{run_name}.json"
    manifest_file.write_text(json.dumps({
        **metadata, "model_dir": run_name, "markets": {crop: item["markets"] for crop, item in info.items()},
        "bands": {crop: items[selected] for crop, items in bands.items()},
    }, indent=2), encoding="utf-8")
    manifest_file.replace(artifact_dir / "manifest.json")
    (HERE / "metrics.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    report(metadata, tried)


def latest_window(runs):
    tail = runs[-1].tail(WINDOW)
    if len(tail) < WINDOW:
        return None
    return {"date": str(tail.index[-1].date()), "prices": tail.modal.tolist()}


def report(metrics, tried):
    def cell(row, key):
        return f"{row[key]['mape']:.2f}% / {row[key]['mae']:.2f}"

    rows = [
        "# Forecast evaluation", "",
        f"Training and evaluation took {metrics['seconds']:.2f} seconds.",
        f"Validation ran from {' through '.join(metrics['validation_dates'])}.",
        f"Test ran from {' through '.join(metrics['test_dates'])} (61 inclusive dates).",
        "All seven targets of each window stay within its split. Metrics pool real target forecasts across dates, markets and horizons.", "",
        "| Model | Onion | Tomato | Potato | Wheat | Soybean | Overall | Validation MAPE |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for key in tried:
        values = [cell(metrics["by_crop"][crop], key) for crop in CROPS]
        rows.append("| " + " | ".join([NAME[key], *values, cell(metrics["overall"], key),
                                      f"{metrics['validation'][key]['mape']:.2f}%"]) + " |")
    rows.extend(["", "Cells report MAPE / MAE in rupees per quintal.",
                 f"The deployed model is {NAME[metrics['selected']]}, selected by overall validation MAPE.",
                 "", "| Crop | Retained series | Trained series | Real date range | Test targets | XGBoost seconds | LSTM seconds |",
                 "| --- | ---: | ---: | --- | ---: | ---: | ---: |"])
    for crop, item in metrics["coverage"].items():
        rows.append(f"| {crop.title()} | {item['series']} | {item['trained_series']} | {' through '.join(item['range'])} | "
                    f"{item['test_real_targets']:,} | {item['xgboost_seconds']:.2f} | {item['lstm_seconds']:.2f} |")
    (HERE / "RESULTS.md").write_text("\n".join(rows) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
