import pandas as pd

from ml.data import clean_prices


def test_cleaning_merges_market_names_drops_bad_rows_and_splits_long_gaps():
    frame = pd.DataFrame([
        ("2025-10-30", "Indore", "Soyabean", 100, 300, 200),
        ("2025-10-30", "Indore APMC", "soybean", 100, 300, 220),
        ("2025-10-30", "Indore(F&V)", "soybean", 100, 300, 240),
        ("2025-10-31", "Indore", "soybean", 500, 50, 99),
        ("2025-11-01", "Indore APMC(F&V)", "soybean", 100, 5000, 3000),
        ("2025-11-02", "Indore APMC", "soybean", 100, 300, 280),
        ("2025-11-07", "Indore APMC", "soybean", 100, 300, 260),
        ("2025-11-08", "Indore APMC", "soybean", 1, 50, 10),
        ("2025-11-07", "Dewas", "soybean", 100, 300, 260),
    ], columns=["date", "mandi", "commodity", "min", "max", "modal"])
    runs, _ = clean_prices(frame, min_real=3)
    assert list(runs) == [("soybean", "indore")]
    first, second = runs["soybean", "indore"]
    assert first.modal.tolist() == [220, 240, 260, 280]
    assert first.real.tolist() == [True, False, False, True]
    assert second.modal.tolist() == [260]


def test_cutoff_prevents_future_prices_from_setting_outlier_threshold():
    frame = pd.DataFrame({
        "date": pd.date_range("2026-01-01", periods=5), "mandi": "Dewas",
        "commodity": "Wheat", "min": 1, "max": 5000, "modal": [100, 100, 1000, 1000, 1000],
    })
    runs, centers = clean_prices(frame, fit_before=pd.Timestamp("2026-01-03"), min_real=2)
    assert centers["wheat", "dewas"] == 100
    assert runs["wheat", "dewas"][0].modal.tolist() == [100, 100]
