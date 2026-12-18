# Forecast evaluation

Training and evaluation took 1144.48 seconds.
Validation ran from 2026-09-17 through 2026-10-16.
Test ran from 2026-10-17 through 2026-12-16 (61 inclusive dates).
All seven targets of each window stay within its split. Metrics pool real target forecasts across dates, markets and horizons.

| Model | Onion | Tomato | Potato | Wheat | Soybean | Overall | Validation MAPE |
| --- | --- | --- | --- | --- | --- | --- | --- |
| XGBoost | 13.26% / 300.53 | 20.48% / 181.55 | 12.61% / 97.67 | 3.43% / 97.03 | 8.07% / 457.40 | 9.49% / 218.48 | 6.83% |
| LSTM | 14.76% / 302.21 | 17.09% / 164.39 | 10.24% / 81.97 | 3.33% / 94.57 | 8.31% / 475.49 | 8.83% / 217.35 | 6.93% |
| 60/40 ensemble | 13.26% / 286.40 | 18.87% / 172.13 | 11.26% / 87.82 | 3.34% / 94.66 | 8.04% / 458.21 | 9.02% / 213.52 | 6.68% |
| Price stays the same | 13.11% / 278.78 | 14.24% / 142.27 | 11.79% / 84.09 | 3.15% / 87.61 | 7.09% / 379.81 | 8.02% / 186.23 | 7.26% |
| Baseline-v0 | 15.50% / 325.37 | 17.81% / 181.87 | 12.21% / 100.48 | 3.45% / 96.14 | 8.91% / 487.85 | 9.46% / 228.49 | 8.12% |
| Ensemble, 50% of predicted change | 12.97% / 276.77 | 16.28% / 154.88 | 11.30% / 84.35 | 3.01% / 84.61 | 7.02% / 381.69 | 8.21% / 187.41 | 6.85% |
| Ensemble, 25% of predicted change | 12.99% / 276.42 | 15.23% / 148.37 | 11.51% / 84.02 | 3.02% / 84.53 | 6.88% / 368.30 | 8.04% / 183.08 | 7.03% |

Cells report MAPE / MAE in rupees per quintal.
The deployed model is 60/40 ensemble, selected by overall validation MAPE.

| Crop | Retained series | Trained series | Real date range | Test targets | XGBoost seconds | LSTM seconds |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| Onion | 57 | 54 | 2024-12-18 through 2026-12-16 | 2,876 | 1.34 | 63.61 |
| Tomato | 43 | 40 | 2024-12-18 through 2026-12-16 | 4,234 | 0.38 | 108.87 |
| Potato | 36 | 35 | 2024-12-18 through 2026-12-16 | 3,191 | 0.97 | 73.04 |
| Wheat | 244 | 239 | 2024-12-18 through 2026-12-16 | 9,670 | 3.04 | 512.34 |
| Soybean | 150 | 146 | 2024-12-18 through 2026-12-16 | 6,196 | 1.16 | 298.35 |

## Split-conformal forecast bands

For each crop and forecast horizon, calibration used signed relative residuals from real targets
in the September 17 through October 16 validation set. The residual is
`(actual modal price - point forecast) / last known price`. The lower and upper residuals
use the 10th and 90th percentile cutoffs with outward finite-sample ranks
`floor(0.1 * (n + 1))` and `ceil(0.9 * (n + 1))` in the sorted residuals, counting from one.
The service multiplies each offset by the last known price and adds it to the existing point
forecast. It rounds the lower bound down and the upper bound up, and clamps both to at least one.
The two offsets can put the entire interval on one side of the point forecast.

Coverage uses the original October 17 through December 16 test windows. It counts a real
reported price as covered when it lands on or between the served bounds. The overall estimate
pools individual forecast targets across markets, crops and horizons.

| Crop | Inside band | Real test targets | Coverage |
| --- | ---: | ---: | ---: |
| Onion | 2,161 | 2,876 | 75.14% |
| Tomato | 2,857 | 4,234 | 67.48% |
| Potato | 2,417 | 3,191 | 75.74% |
| Wheat | 4,956 | 9,670 | 51.25% |
| Soybean | 5,676 | 6,196 | 91.61% |
| **Overall** | 18,067 | 26,167 | 69.04% |

| Horizon day | Inside band | Real test targets | Coverage |
| --- | ---: | ---: | ---: |
| 1 | 2,653 | 3,733 | 71.07% |
| 2 | 2,555 | 3,670 | 69.62% |
| 3 | 2,499 | 3,674 | 68.02% |
| 4 | 2,502 | 3,655 | 68.45% |
| 5 | 2,561 | 3,749 | 68.31% |
| 6 | 2,575 | 3,779 | 68.14% |
| 7 | 2,722 | 3,907 | 69.67% |

### Coverage by crop and horizon

| Crop | Day 1 | Day 2 | Day 3 | Day 4 | Day 5 | Day 6 | Day 7 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Onion | 77.29% | 72.46% | 70.94% | 77.67% | 74.38% | 75.43% | 77.60% |
| Tomato | 71.45% | 74.20% | 66.55% | 66.39% | 62.04% | 64.57% | 67.14% |
| Potato | 84.82% | 76.82% | 78.20% | 73.39% | 75.72% | 71.55% | 70.04% |
| Wheat | 53.28% | 51.29% | 49.34% | 49.29% | 51.42% | 50.75% | 53.28% |
| Soybean | 87.74% | 89.85% | 92.00% | 92.81% | 92.97% | 92.76% | 93.13% |

The previous symmetric interval covered 66.90% on the same test windows.
Validation also guided model selection, and price errors can be dependent over time. The
80% level is a calibration target. The table reports real test coverage.

To reproduce the calibration and test replay from the saved models, run `python -m ml.calibrate`.
The percentile offsets, calibration counts and test coverage counts are recorded in [metrics.json](metrics.json).
