# AgriLink backend

Node.js, Express and MongoDB. The full specification is in [`../CLAUDE.md`](../CLAUDE.md).

## Run

```
npm install
# copy .env.example to .env, then set MONGODB_URI and JWT_SECRET
npm run seed    # deletes and reloads the sample data
npm run dev     # http://localhost:4000
npm test        # uses a temporary in-memory MongoDB, not your database
```

## API built so far

| Method | Route | Who | Body |
|---|---|---|---|
| GET | `/health` | public | |
| POST | `/api/auth/register` | public | `{ role: "farmer", name, phone, password, village, district, crops?, language? }`, the same with `role: "fpo"` and an optional `fpo: { name? }`, or `{ role: "buyer", name, phone, password, business: { name, gstin?, type?, city?, apmcLicence? }, crops?, language? }` |
| POST | `/api/auth/login` | public | `{ identifier, password }`: phone for farmer, FPO and buyer, email for admin |
| GET | `/api/auth/me` | signed in | |
| PATCH | `/api/auth/me` | signed in | `language`, `name`; farmer and FPO also `village`, `district`, `crops` (FPO also `fpo: { name }`); buyer also `district`, `crops`, `business` |

### Prices

| Method | Route | Who | Query or body |
|---|---|---|---|
| GET | `/api/commodities` | public | |
| GET | `/api/mandis` | public | |
| GET | `/api/model` | public | forecast model name and measured MAPE |
| GET | `/api/prices/snapshot?days=60` | signed in | history and forecast for every crop and mandi (the frontend loads this) |
| GET | `/api/prices/latest` | signed in | `commodity` |
| GET | `/api/prices/history` | signed in | `commodity`, `mandi`, `days?` (default 60) |
| GET | `/api/prices/forecast` | signed in | `commodity`, `mandi` |
| POST | `/api/prices/best-mandi` | farmer, FPO, buyer | `{ commodity, quantity, ratePerKm?, useForecast?, from?: { lat, lng } }` |

### Marketplace

`:id` and `:bidId` accept the readable code (`LST-1042`, `BID-3301`, `ORD-509`) or the database id.

| Method | Route | Who | Query or body |
|---|---|---|---|
| GET | `/api/listings` | public | `commodity`, `grade`, `status`, `mine`, `radiusKm`, `near=lat,lng`, `sort=new\|floor\|floor_desc\|qty\|near`, `limit` |
| POST | `/api/listings` | farmer, FPO | `{ commodity, quantity, grade, floorPrice, note?, readyFrom?, pickup?: { village, district, location? } }` |
| GET | `/api/listings/advisory` | farmer, FPO | `commodity`, `grade?`, `quantity?` |
| GET | `/api/listings/:id` | public | bids shown depend on who asks |
| PATCH | `/api/listings/:id` | owner | `{ quantity?, grade?, floorPrice?, note?, readyFrom? }` or `{ status: "CANCELLED" }` |
| POST | `/api/listings/:id/bids` | buyer | `{ bidPrice }` |
| POST | `/api/listings/:id/bids/:bidId/accept` | owner | |
| GET | `/api/orders` | farmer, FPO, buyer, admin | |
| PATCH | `/api/orders/:id/advance` | farmer or FPO of the order | |

### Notifications and alerts

| Method | Route | Who | Query or body |
|---|---|---|---|
| GET | `/api/notifications` | signed in | `channel=SMS\|App` |
| PATCH | `/api/notifications/:id/read` | signed in | |
| GET, POST | `/api/alerts` | farmer, FPO, buyer | `{ commodity, mandi, op: ">" or "<", price }` |
| PATCH, DELETE | `/api/alerts/:id` | owner | any of the above, or `{ on }` |

### Admin (all need an admin token)

| Method | Route | Query or body |
|---|---|---|
| GET | `/api/admin/metrics` | overview: users, listings, orders by stage, `gmv` (completed), `tradeValue` (all), trades per day, ingestion grid, model |
| GET | `/api/admin/model` | |
| POST | `/api/admin/sync` | |
| GET | `/api/admin/users` | `search`, `role`, `blocked`, `page`, `limit` |
| PATCH | `/api/admin/users/:id` | `{ blocked: true or false }` |
| GET | `/api/admin/listings` | `status`, `commodity`, `page`, `limit` |
| GET | `/api/admin/orders` | `stage`, `page`, `limit` |
| GET | `/api/admin/notifications` | `channel`, `kind`, `page`, `limit` |
| GET, POST | `/api/admin/mandis` | `{ nameEn, nameHi?, district, lat, lng, feePct? }` |
| PATCH | `/api/admin/mandis/:slug` | any of the above, or `{ active }` |
| GET, POST | `/api/admin/commodities` | `{ nameEn, nameHi, category, color? }` |
| PATCH | `/api/admin/commodities/:slug` | any of the above |
| POST | `/api/admin/reset-demo` | `{ "confirm": "RESET" }` deletes and reloads all data; off when `NODE_ENV=production` |

**Blocked users:** their open lots are hidden from browsing and take no bids, and their pending
bids are not shown to farmers, counted or accepted. Nothing is edited, so unblocking restores it
all. If the lot sells to someone else in the meantime, that bid is closed like any other.

The reported MAPE is measured by replaying `baseline-v0` over the stored prices, 7 days ahead.
Sample rows are left out: each replay starts from a real price and is scored on real prices only.
On a freshly seeded database there is nothing to measure, so the figures are empty.
The time of the last sync is kept in memory, so a restart clears it.

## Prices, forecast and SMS

- **Sync:** runs daily at 06:00 IST. With `DATA_GOV_API_KEY` empty it fetches nothing; alerts are
  still checked against the stored prices. That data.gov.in feed only holds the current day;
  `npm run backfill` loads past days from a second resource, and `npm run export-history` saves
  2 years to `data/agmarknet_history_long.csv` without touching the database (run it again if it stops). A real price
  replaces any stored price for the same mandi, crop and date; mandis that did not report keep theirs.
- **Forecast:** `baseline-v0`, a 7 day moving average carried along the 14 day trend, with a
  low/high band. A mandi and crop gets a
  forecast only after 7 consecutive days of real prices (`source`, with gaps of up to 2 days filled
  between real prices). Until then the API returns `available: false`, an empty `days` list and no
  advice, and best mandi ranks it on today's price. The forecast uses only the real days.
- **Sell/hold advice:** only when the model's MAPE is more than `ADVICE_MIN_GAIN` points (default 0)
  below that of "price stays the same". Then `advice` is `true`, `trend` is `hold` above +3% over 7
  days, else `sell`, and best mandi can rank on the forecast. Otherwise `trend` is `null`,
  `adviceNote` says why, and best mandi uses today's price. An ML forecast is judged on the
  `metrics.mape` and `metrics.naiveMape` the ML service sends, measured on real prices.
- **Distance:** OSRM road distance; if it fails or takes over 3 seconds, straight line × 1.28.
- **SMS:** a mock that prints to the server console.

`register` (201) and `login` (200) return `{ token, user }`. Send the token as
`Authorization: Bearer <token>`; it lasts 7 days. Errors look like
`{ "error": { "code": "...", "message": "..." } }`.

Passwords need at least 6 characters. After 5 failed sign-ins an account is blocked for 15
minutes; each IP gets 20 failed sign-ins and 20 sign-up attempts per hour. The counters are held
in memory, so restarting the server clears them.

## Demo logins (seed data)

| Role | Identifier | Password |
|---|---|---|
| farmer | `9827041234` | `farmer123` |
| buyer | `9893012345` | `buyer123` |
| admin | `admin@agrilink.in` | `admin123` |
