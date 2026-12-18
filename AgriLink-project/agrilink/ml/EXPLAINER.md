# How AgriLink forecasts mandi prices

## Data and cleaning

The input is the local Agmarknet export for Madhya Pradesh with 395,871 rows. It contains onion, tomato, potato,
wheat and soybean records from December 2024 to December 2026. A row can describe a particular
variety or grade. The forecast estimates the daily modal price in rupees per quintal.

I removed the APMC and (F&V) suffixes so a change in a mandi label would not split its history.
I dropped invalid minimum and maximum prices and filtered prices outside 0.2 to 5 times each
series' training-period median. I took the median modal price when several rows described the
same mandi, crop and day. A series needed 150 reported days. I filled gaps of one or two days by
interpolating between reports and broke the series at longer gaps. Training windows start from
the last known real price.

## What the models learn

Each crop has one XGBoost model and one LSTM trained on its markets. Both predict the percentage
change from the last known price for days 1 through 7. Multiplying the last price by one plus the
predicted change gives a price forecast.

- **XGBoost** sees price lags of 1, 2, 3, 7 and 14 days, 7- and 14-day means and standard
  deviations, day of week, month, market ID and the forecast horizon. It learns rules that combine
  these inputs, such as how a recent price change and high volatility affect the next few days.
- **LSTM** reads the previous 30 daily prices in order. Its layers have 64 and 32 units, followed
  by seven outputs. Huber loss reduces the impact of very large errors, and Adam updates the
  model weights at a learning rate of 0.001. Price inputs are scaled using training-period medians.
- **Ensemble** takes 60% of the XGBoost predicted change and 40% of the LSTM predicted change.
  Two variants move the blended prediction closer to the last price by retaining 50% or 25%
  of that change. Validation MAPE determines which ensemble variant the service uses.

## Evaluation

The models trained on targets before September 17, 2026. September 17 through October 16 was
validation, used for early stopping and selection. October 17 through December 16 was the held-out
test. Those exact dates span 61 days inclusive. No windows were shuffled or allowed to span a
long gap. Evaluation counts only real reported prices as targets and uses the same targets for
all five model types.

MAPE is the average absolute error as a percentage of the actual price. MAE is the average absolute
error in rupees per quintal. The simplest comparison keeps the last observed price unchanged.
AgriLink's baseline-v0 instead extends a seven-day moving average along a 14-day trend.

| Model | Test MAPE | Test MAE (rupees per quintal) |
| --- | ---: | ---: |
| XGBoost | 9.49% | 218.48 |
| LSTM | 8.83% | 217.35 |
| 60/40 ensemble | 9.02% | 213.52 |
| Price stays the same | 8.02% | 186.23 |
| Baseline-v0 | 9.46% | 228.49 |
| Ensemble retaining 50% of predicted change | 8.21% | 187.41 |
| Ensemble retaining 25% of predicted change | 8.04% | 183.08 |

The original 60/40 ensemble trailed the last-price benchmark on overall test MAPE.
Validation selected 60/40 ensemble. At the default threshold,
it clears the advice gate for potato.
The completed run took 19.1 minutes. [Full per-crop results](RESULTS.md).

### How often the band covered the real price

For each crop and each forecast day, I measured how far the actual price was above or below
the forecast during validation, as a share of the last known price. The 10th and 90th percentile
offsets set the lower and upper bounds. This lets one side of the band extend farther than the
other while keeping the forecast price the same.

On the held-out test dates, I counted each real price that fell on or between the bounds.
Each day in each forecast counts separately.

| Crop | Inside band | Real test targets | Coverage |
| --- | ---: | ---: | ---: |
| Onion | 2,161 | 2,876 | 75.14% |
| Tomato | 2,857 | 4,234 | 67.48% |
| Potato | 2,417 | 3,191 | 75.74% |
| Wheat | 4,956 | 9,670 | 51.25% |
| Soybean | 5,676 | 6,196 | 91.61% |
| **Overall** | 18,067 | 26,167 | 69.04% |

| Days ahead | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Coverage | 71.07% | 69.62% | 68.02% | 68.45% | 68.31% | 68.14% | 69.67% |

The previous band covered 66.90% on the same dates. The 80% calibration
target describes how the bounds were chosen. The percentages above show how they performed in testing.

[Detailed test counts by horizon](RESULTS.md).

## Limitations

The pooled numbers give more weight to markets with frequent reports. Imputation helps form
continuous input windows, but it can smooth abrupt changes. The model sees prices and calendar
features, so it cannot anticipate a sudden supply shock or policy change from those inputs alone.
The backend uses the baseline for a live market without enough usable days for ML. Selling advice
requires an improvement over the last-price comparison on real prices.

## Viva questions

1. **Why did you merge mandi names?** A suffix change would otherwise divide one market into two
   series and make both histories shorter.
2. **Why use a median on days with multiple reports?** A single unusual variety price has less
   influence on the day's value.
3. **Why fill only short gaps?** Prices can move considerably during a long gap, so windows stop
   at the break rather than rely on invented prices.
4. **Why predict percentage changes?** A 100-rupee move means something different for a crop
   priced at 500 rupees than for a crop priced at 5,000 rupees.
5. **Why use both models?** XGBoost combines price and calendar features. The LSTM can learn
   patterns from the order of recent daily prices.
6. **Why split by time?** A real forecast can use only what was known before the forecast date.
   Random splitting could put newer information into training.
7. **Why compare with the last known price?** Recent prices are often a strong forecast. A model
   should demonstrate an improvement before AgriLink uses it for advice.
8. **What does a forecast band tell the farmer?** It shows a range based on past forecast errors.
   A price outside that range is still possible.
