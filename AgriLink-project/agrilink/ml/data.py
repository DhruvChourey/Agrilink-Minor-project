"""Price cleaning and features shared by training and serving."""
import re

import numpy as np
import pandas as pd

CROPS = ("onion", "tomato", "potato", "wheat", "soybean")
WINDOW = 30
HORIZON = 7
LAGS = (1, 2, 3, 7, 14)


def market_key(name):
    clean = re.sub(r"\(\s*F\s*&\s*V\s*\)|\s+APMC\b", "", name, flags=re.I)
    return " ".join(clean.casefold().split())


def crop_key(name):
    key = name.strip().casefold()
    return "soybean" if key == "soyabean" else key


def clean_prices(frame, fit_before=None, min_real=150):
    frame = frame.copy()
    frame["date"] = pd.to_datetime(frame["date"], errors="coerce").dt.normalize()
    for col in ("min", "max", "modal"):
        frame[col] = pd.to_numeric(frame[col], errors="coerce")
    frame = frame.dropna(subset=["date", "mandi", "commodity", "min", "max", "modal"])
    frame = frame[np.isfinite(frame[["min", "max", "modal"]]).all(axis=1)]
    frame["mandi"] = frame["mandi"].map(market_key)
    frame["commodity"] = frame["commodity"].map(crop_key)
    frame = frame[(frame["mandi"] != "") & frame["commodity"].isin(CROPS)
                  & (frame["min"] <= frame["max"]) & (frame["modal"] > 0)]
    keys = ["commodity", "mandi"]
    # Use one median per market/day when fitting the filter, so varieties do not overweight a day.
    fit = frame if fit_before is None else frame[frame["date"] < fit_before]
    medians = fit.groupby([*keys, "date"])["modal"].median().groupby(level=[0, 1]).median()
    frame = frame.join(medians.rename("center"), on=keys)
    frame = frame[frame["modal"].between(frame["center"] * .2, frame["center"] * 5)]
    daily = frame.groupby([*keys, "date"], as_index=False)["modal"].median()

    runs = {}
    for key, group in daily.groupby(keys):
        if len(group) < min_real:
            continue
        days = group.set_index("date")["modal"].sort_index()
        split = days.index.to_series().diff().dt.days.gt(3).cumsum()
        runs[key] = []
        for _, block in days.groupby(split):
            calendar = block.asfreq("D")
            runs[key].append(pd.DataFrame({
                "modal": calendar.interpolate(method="time"),
                "real": calendar.notna(),
            }))
    return runs, medians


def tree_features(windows, dates, markets, centers):
    """Lag 1 is the most recently observed day. Price features use the series training median."""
    scaled = windows / np.asarray(centers).reshape(-1, 1)
    return np.column_stack([
        *(scaled[:, -lag] for lag in LAGS),
        *(feature for size in (7, 14) for feature in
          (scaled[:, -size:].mean(axis=1), scaled[:, -size:].std(axis=1))),
        dates.dayofweek, dates.month, markets,
    ]).astype(np.float32)


def sequence_features(windows, centers):
    return (windows / np.asarray(centers).reshape(-1, 1)).astype(np.float32)[..., None]


def with_horizons(features):
    steps = np.tile(np.arange(1, HORIZON + 1, dtype=np.float32), len(features))
    return np.column_stack([np.repeat(features, HORIZON, axis=0), steps])


def as_price(anchor, change):
    return np.maximum(1, np.floor(anchor * (1 + change) + .5))


def baseline(windows):
    """Price point prediction from backend/src/services/baseline.js, including JS rounding."""
    offsets = np.arange(14) - 6.5
    slope = windows[:, -14:] @ offsets / (offsets @ offsets)
    level = windows[:, -7:].mean(axis=1)
    return np.maximum(1, np.floor(level[:, None] + slope[:, None] * np.arange(4, 11) + .5))
