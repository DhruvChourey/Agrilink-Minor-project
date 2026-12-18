# AgriLink — Smart Farmer Market Linkage and Price Discovery Platform

Minor project, Department of CSE, Acropolis Institute of Technology and Research (AITR), Indore.
Team: Harsh Yadav, Dhruv Chourey, Devanshu Shukla. Guide: Dr Leeladhar Chourasiya.

AgriLink helps farmers and FPOs in Madhya Pradesh see today's mandi prices, a 7-day price
forecast and the mandi that pays most after transport. It also lets verified buyers bid
directly on farmers' produce lots.

> **Current scope: frontend, backend and the ML forecasting service.** Train from local CSVs.
> Keep existing Atlas price data intact. Demo seed and reset are destructive.

---

## 1. Repository layout

```
agrilink/
├── CLAUDE.md            ← this file
├── frontend/            ← DONE. React app. Do not redesign.
├── backend/             ← Node.js + Express + MongoDB (build this)
└── ml/                  ← Python 3.11 + FastAPI (XGBoost + LSTM)
```

---

## 2. Tech stack (must match the project report)

| Layer | Stack |
|---|---|
| Frontend | React 19 + Vite, Tailwind CSS 3, Chart.js (react-chartjs-2), GSAP + ScrollTrigger + SplitText, Lenis, Three.js, lucide-react |
| Backend | Node.js v20+, Express.js, Mongoose, JWT (HS256), bcrypt, node-cron, express-rate-limit, express-validator (or zod), helmet, cors, morgan |
| Database | MongoDB Atlas, database name `agrilink_db` |
| External | data.gov.in Agmarknet mandi price API, OSRM routing API, SMS gateway (mocked in development) |
| Testing | Jest + Supertest (backend), mongodb-memory-server for tests, Postman collection |
| Forecasting | Python 3.11, FastAPI + Uvicorn, Pydantic, Pandas, XGBoost, TensorFlow/Keras LSTM, PyTest |

Use ES modules (`"type": "module"`) in the backend. Keep dependencies minimal.

---

## 3. Frontend (already built). What you need to know

Location: `frontend/`. Run with `npm install && npm run dev` (Vite, port 5173).

**Routing** is plain hash names (`#dashboard`, not `#/dashboard`), handled in `src/lib/router.js`.
Routes:

| Route | Page file | Who uses it |
|---|---|---|
| `#` | `pages/Landing.jsx` | public website (3D hero) |
| `#platform` | `pages/Platform.jsx` | architecture page |
| `#login` | `pages/auth/LoginChooser.jsx` | choose role |
| `#login-farmer` | `pages/auth/FarmerLogin.jsx` | farmer / FPO mobile + password sign-in + register |
| `#login-buyer` | `pages/auth/BuyerLogin.jsx` | buyer mobile + password sign-in + business register |
| `#login-admin` | `pages/auth/AdminLogin.jsx` | admin email + password |
| `#dashboard` | `pages/app/Dashboard.jsx` | farmer |
| `#prices` | `pages/app/Prices.jsx` | all roles |
| `#best-mandi` | `pages/app/BestMandi.jsx` | farmer, buyer |
| `#new-listing` | `pages/app/NewListing.jsx` | farmer |
| `#listings` | `pages/app/MyListings.jsx` | farmer (bids + accept) |
| `#market` | `pages/app/Market.jsx` | buyer (filters + bid) |
| `#orders` | `pages/app/Orders.jsx` | farmer, buyer |
| `#alerts` | `pages/app/Alerts.jsx` | farmer, buyer |
| `#admin` | `pages/app/Admin.jsx` | admin |

**Data (Phase 6 done):**
- `src/lib/api.js` is the only door to the backend (JWT in localStorage; a 401 or a blocked
  account signs out and goes to `#login`).
- `src/lib/store.jsx` is "live" once signed in: actions call the API and then reload. Server
  data is never written to localStorage.
- `src/lib/live.js` turns API answers into the shapes the screens draw, and `hydrate()` in
  `src/lib/data.js` swaps the sample market data for the server's.
- "Demo" mode (the sample data in `data.js`) is used when `VITE_DEMO=true` or the server
  cannot be reached.
- UI settings (theme, palette, effects, sidebar, language) stay in localStorage.
- Forecast accuracy and model name come from `GET /api/model` and `/admin/metrics`.

**Design rules for any frontend change:**
- Do NOT change the look, colours, animations or layout. Only wire data.
- One exception, **in Phase 6 only**: the login pages (`pages/auth/*` and their shared
  `components/auth.jsx`) may be edited to replace the OTP/TOTP steps with a password field,
  keeping the same styling, and to add a "Use demo account" link (demo logins in section 4).
  Done: the login screens use passwords.
- Colours come from CSS variables in `src/index.css` (5 palettes via `data-palette`).
  Never hard-code hex colours in components.
- Use the existing components: `card`, `btn btn-primary`, `Badge`, `Stat`, `Modal`, `Toast`
  (`notify(msg, 'ok' | 'err' | 'sms')`), `PageHead`, `Segmented`.
- Keep Hindi/English working through `t()` from the store (`src/lib/i18n.js`).
- Show loading states as skeletons inside the existing cards, and errors with `notify(..., 'err')`.

---

## 4. Domain rules (the important logic)

- **Roles:** `farmer`, `fpo`, `buyer`, `admin`. In the UI, `fpo` users see the farmer console.
- **Login:** password only.
  - Farmer / FPO / buyer: mobile number + password. They sign up themselves; sign-up can never
    create an `admin`.
  - Admin: email + password. No self sign-up for admins; create the first admin with a seed script.
  - Passwords: at least 6 characters. Store only a bcrypt hash and never return it from the API.
  - Rate-limit login and register (e.g. 5 failed tries per 15 min per phone or email, 20 per hour
    per IP).
  - Indian mobile numbers: `/^[6-9]\d{9}$/`. GSTIN (optional, buyers): `/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/`.
- **Demo logins** (seed data only; `npm run seed` refuses to run when `NODE_ENV=production`):

  | Role | Sign in with | Password | Seeded as |
  |---|---|---|---|
  | farmer | `9827041234` | `farmer123` | Ramesh Patel |
  | buyer | `9893012345` | `buyer123` | Shree Ganesh Traders |
  | admin | `admin@agrilink.in` | `admin123` | AgriLink Admin |
- **JWT:** HS256, claims `{ sub: userId, role }`, 7-day expiry. Send as `Authorization: Bearer <token>`.
  Cross-role mutations return **403**.
- **Listings:** quantity > 0 (qtl), floorPrice > 0 (₹/qtl), grade `A | B | C`, status `OPEN | SOLD | CANCELLED`.
- **Bids:** `bidPrice >= listing.floorPrice`, else **HTTP 400** with message
  `"Bid is below the farmer's floor price of ₹X/qtl"`. Buyers can't bid on SOLD lots or
  on their own lots. Status `PENDING | ACCEPTED | REJECTED`.
- **Accept bid (atomic, MongoDB transaction):** create the order, mark the listing SOLD,
  mark this bid ACCEPTED and all other bids on the lot REJECTED, then send SMS to the
  farmer and the buyer. Accepting twice must be impossible.
- **Order stages:** `0 Confirmed → 1 Dispatched → 2 In transit → 3 Completed`. The farmer (or FPO)
  advances it; each change logs a notification + SMS to both parties.
- **Best mandi:** `net per qtl = expected modal − (road km × ₹ per km ÷ quantity) − 1% market fee`.
  Vehicle rates: tractor trolley ₹22/km, mini truck ₹28/km, 407 truck ₹35/km.
  Distance from OSRM `/route/v1/driving`; if OSRM fails or takes > 3 s, use Haversine × 1.28.
- **Price sync:** node-cron daily at **06:00 IST** (`TZ=Asia/Kolkata`). Fetch Agmarknet rows for
  the pilot crops and mandis from data.gov.in, normalise names, upsert into `mandiprices`.
  Fill a missing day by linear interpolation and set `filled: true`. Admin can trigger a sync manually.
- **Price alerts:** after each sync, if the latest modal price is past a user's alert (`>` or
  `<`), send one SMS per alert per day.
- **SMS:** a provider interface `sendSms(phone, text)`. In development it only logs to the console
  and the `notifications` collection. A real provider (e.g. MSG91/Fast2SMS) is plugged in later via env.
- **Pilot data:** 5 crops (onion, tomato, potato, wheat, soybean). 8 MP mandis: Indore, Dewas,
  Ujjain, Shajapur, Sehore, Bhopal, Ratlam, Mandsaur, with lat/lng from `frontend/src/lib/data.js`.
- **Out of scope:** payments, escrow, logistics booking.

---

## 5. Database: exactly 9 collections (from the report)

| Collection | Key fields |
|---|---|
| `users` | name, phone (unique, sparse), email (admins), passwordHash, role, language `hi/en`, district, village, location (GeoJSON Point, 2dsphere), crops[], business {name, type, city, gstin, apmcLicence} for buyers, fpo {name, regNo, members} for FPOs, **alerts[]** {commodityId, mandiId, op, price, on, lastSentAt}, blocked, lastActiveAt, createdAt |
| `commodities` | slug, nameEn, nameHi, category, unit `quintal`, color |
| `mandis` | slug, nameEn, nameHi, district, state `MP`, location (GeoJSON Point), feePct (0.01), active |
| `mandiprices` | mandiId, commodityId, date, minPrice, maxPrice, modalPrice, arrivals, filled, source. **Unique index `{ mandiId, commodityId, date }`** |
| `priceforecasts` | mandiId, commodityId, forecastDate, generatedAt, days[] {date, modal, lo, hi}, modelVersion, metrics {mae, rmse, mape} |
| `listings` | code `LST-1042`, farmerId, commodityId, quantity, grade, floorPrice, note, photos[], readyFrom, pickup {village, district, location}, status, createdAt |
| `bids` | code `BID-3301`, listingId, buyerId, bidPrice, status, createdAt. Index `{ listingId, bidPrice: -1 }` |
| `orders` | code `ORD-509`, listingId, bidId, farmerId, buyerId, commodityId, quantity, finalPrice, totalAmount, stage (0–3), stageHistory[] {stage, at, by}, createdAt |
| `notifications` | userId, kind `bid / price / forecast / order / listing / system`, channel `SMS / App`, text, meta, sentAt, read |

Price alerts live inside `users.alerts` so the database stays at 9 collections as in the report.
Human-readable codes (`LST-`, `BID-`, `ORD-`) come from a small counter helper.

---

## 6. REST API

Base path `/api`. JSON only. Errors look like `{ "error": { "code": "BID_BELOW_FLOOR", "message": "..." } }`.

**Auth**
| Method | Route | Role | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{ role, name, phone, password, ... }` → 201 `{ token, user }`; role `farmer` (with `village`, `district`), `fpo` (same, plus optional `fpo {name, regNo, members}`) or `buyer` (with `business {name, gstin?}`); 409 if the phone is taken |
| POST | `/auth/login` | public | `{ identifier, password }` → `{ token, user }`; identifier is the phone (farmer, fpo, buyer) or email (admin); any wrong detail gives the same 401 |
| GET | `/auth/me` | any | `{ user }` |
| PATCH | `/auth/me` | any | language and own profile fields; phone, email, role and password can't be changed here |

**Prices**
| Method | Route | Role | Notes |
|---|---|---|---|
| GET | `/commodities` | public | list |
| GET | `/mandis` | public | list with coordinates |
| GET | `/model` | public | forecast model name and measured MAPE; shown on the public pages and Mandi prices; the Admin screen uses `/admin/metrics` |
| GET | `/prices/snapshot?days=60` | any | history and 7-day forecast for every crop and mandi in one answer (what the frontend loads) |
| GET | `/prices/latest?commodity=onion` | any | latest min/max/modal per mandi + today's change % |
| GET | `/prices/history?commodity=&mandi=&days=60` | any | daily series; `days` 2–365, default 60 |
| GET | `/prices/forecast?commodity=&mandi=` | any | 7 days + trend badge (`hold` / `sell`) |
| POST | `/prices/best-mandi` | farmer, buyer | `{ commodity, quantity, ratePerKm, useForecast, from? }` → ranked list with gross, transport, fees, net, km |

**Listings, bids, orders**
| Method | Route | Role | Notes |
|---|---|---|---|
| POST | `/listings` | farmer, fpo | create; response includes the floor-price advisory |
| GET | `/listings` | public (token optional) | filters: `commodity, grade, status, radiusKm, near=lat,lng, mine=true, sort, limit`; `mine=true` needs a token; never returns phone numbers |
| GET | `/listings/:id` | public (token optional) | includes bids (farmer owner and admin see all, buyer sees own, signed out none) |
| PATCH | `/listings/:id` | owner | edit while OPEN, or `{ status: "CANCELLED" }` (rejects pending bids) |
| GET | `/listings/advisory?commodity=&grade=&quantity=` | farmer | suggested floor range + best mandi |
| POST | `/listings/:id/bids` | buyer | 400 if below floor; SMS to farmer |
| POST | `/listings/:id/bids/:bidId/accept` | owner farmer | transaction; returns the order |
| GET | `/orders` | farmer, buyer, admin | own orders; admin sees all |
| PATCH | `/orders/:id/advance` | farmer / FPO of the order | next stage + SMS to both |

`:id` and `:bidId` accept the readable code (`LST-1042`) or the database id.

**Notifications and alerts**
| Method | Route | Role |
|---|---|---|
| GET | `/notifications?channel=` | any |
| PATCH | `/notifications/:id/read` | any |
| GET / POST / PATCH / DELETE | `/alerts`, `/alerts/:id` | farmer, buyer |

**Admin**
| Method | Route | Notes |
|---|---|---|
| GET | `/admin/metrics` | users by role, listings by status, pending bids, orders by stage, `gmv` (completed orders), `tradeValue` (all orders), trades per day (7 days, IST), ingestion grid + last sync, model MAPE |
| GET | `/admin/model` | active model version, measured MAPE and naive MAPE (overall and per crop), last baseline forecast or ML training time |
| POST | `/admin/sync` | run the Agmarknet sync now; without `DATA_GOV_API_KEY` the fetch is skipped and only alerts are checked |
| GET | `/admin/users?search=&role=&blocked=&page=&limit=` | search name, phone, email, district, business or FPO name |
| PATCH | `/admin/users/:id` | `{ blocked }`; a blocked user gets 403 `ACCOUNT_BLOCKED` at sign-in and on every token request; admins can't be blocked. Their open lots are hidden and take no bids, and their pending bids are not shown, counted or accepted; unblocking restores all of it |
| GET | `/admin/listings?status=&commodity=&page=&limit=` | all listings, with farmer phone |
| GET | `/admin/orders?stage=&page=&limit=` | all orders, both parties |
| GET | `/admin/notifications?channel=&kind=&page=&limit=` | notification / SMS log |
| GET / POST / PATCH | `/admin/mandis[/:slug]`, `/admin/commodities[/:slug]` | master data; `active: false` pauses a mandi (not Indore, the reference mandi) |
| POST | `/admin/reset-demo` | `{ "confirm": "RESET" }`; deletes and re-seeds everything; refused when `NODE_ENV=production` |

`GET /health` returns `{ ok: true, db: "up" }`.

---

## 7. Forecasting service

- `python -m ml.train` trains one XGBoost and one LSTM per crop using local Agmarknet CSV
  history. Calibration and early stopping use the chronological validation slice. See
  [ml/RESULTS.md](ml/RESULTS.md) for coverage, test metrics and training time.
- With `ML_ENABLED=true`, `getForecast(commodityId, mandiId)` asks FastAPI for a seven-day
  forecast using the mandi name, crop slug and latest 30 usable daily prices. The service loads
  its models at startup and exposes model metadata through `GET /health`.
- A response that fails, exceeds three seconds or has insufficient history falls back to
  `baseline-v0`. The baseline uses a seven-day moving average, 14-day slope and volatility.
- A forecast requires at least seven usable days ending on a real Agmarknet price. At most
  two interpolated days between reported prices can bridge a gap. Forecast figures and bands
  continue to use the existing application fields.
- Sell/hold advice and forecast-based rankings require real-price MAPE below the last-known-price
  benchmark by more than `ADVICE_MIN_GAIN`. Each ML forecast uses its crop-specific score.
  The backend continues to calculate best-mandi distances using OSRM with a Haversine fallback.

---

## 8. Backend structure

```
backend/
├── package.json
├── .env.example
├── src/
│   ├── server.js            # starts app + cron
│   ├── app.js               # express app, middleware, routes (exported for tests)
│   ├── config/env.js        # reads + validates env
│   ├── db.js
│   ├── models/              # 9 Mongoose models
│   ├── routes/              # auth, prices, listings, orders, notifications, alerts, admin
│   ├── controllers/
│   ├── middleware/          # auth (JWT), requireRole, validate, rateLimit, errorHandler
│   ├── services/            # sms, agmarknet, forecast, bestMandi, osrm, codes, notify
│   ├── jobs/priceSync.js    # node-cron 06:00 IST
│   └── utils/
├── scripts/seed.js          # loads the same sample data as frontend/src/lib/data.js
└── tests/                   # Jest + Supertest + mongodb-memory-server
```

---

## 9. Environment variables (`backend/.env`, never commit)

```
PORT=4000
NODE_ENV=development
MONGODB_URI=mongodb+srv://...
JWT_SECRET=change-me
CORS_ORIGIN=http://localhost:5173
DATA_GOV_API_KEY=
OSRM_BASE_URL=https://router.project-osrm.org
SMS_PROVIDER=mock
SMS_GATEWAY_TOKEN=
ML_ENABLED=false
ML_SERVICE_URL=http://127.0.0.1:8000
ADVICE_MIN_GAIN=0
TZ=Asia/Kolkata
```

Frontend (`frontend/.env`): `VITE_API_URL=http://localhost:4000/api`, and `VITE_DEMO=false`
(when `true`, or when the API is unreachable, the frontend falls back to `data.js` sample data).

---

## 10. Build order (do one phase at a time, plan first, stop after each)

1. **Backend skeleton:** Express app, env validation, DB connect, error handler, health route,
   9 Mongoose models with indexes, `scripts/seed.js` mirroring `data.js` (+ the demo logins
   in section 4).
2. **Auth:** register farmer/FPO/buyer, password login (phone, or email for admin), JWT,
   `requireRole`, rate limits. Tests.
3. **Prices:** commodities, mandis, latest, history, baseline forecast, best-mandi (OSRM +
   fallback), node-cron sync from data.gov.in with interpolation, manual admin sync. Tests for the
   best-mandi maths.
4. **Marketplace:** listings (+ advisory), bids (floor check), accept (transaction), orders +
   advance, notifications, alerts (checked after each sync). Tests for bid below floor (400), accept
   flow, double-accept, and the cross-role 403.
5. **Admin:** metrics, master data, users, reset-demo.
6. **Connect frontend:** add `frontend/src/lib/api.js` (fetch wrapper with JWT from localStorage,
   401 → go to `#login`), replace reducer actions with API calls (keep demo fallback), wire every
   login page and app page listed in section 3. No visual changes, except the login-page
   exception in section 3.
7. **Postman collection + README** with setup steps and the 2-minute demo script.

8. **ML forecasting:** train locally, evaluate with held-out real prices, serve models and verify the backend fallback.

After every phase: run the server, run `npm test`, show what changed, and wait.

---

## 11. Conventions

- Validate every request body and query. Numbers come in as strings from query params, so parse them.
- Never log passwords or tokens outside development.
- Money is in ₹ per quintal as integers. Format only in the frontend.
- Dates: store UTC, compute the "day" for mandi prices in IST.
- Keep controllers thin and put logic in `services/`.
- Commit messages: `feat(backend): ...`, `fix(frontend): ...`.
- If something in this file conflicts with the project report, ask before changing it.

## 12. Commands

```
# backend
cd backend && npm install
npm run dev        # nodemon src/server.js
npm test           # jest

# frontend
cd frontend && npm install
npm run dev        # http://localhost:5173
npm run build

# from the project root
conda activate agrilink-ml
python -m ml.train
python -m pytest ml/tests
npm run dev:all
```
