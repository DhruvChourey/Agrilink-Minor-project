# AgriLink

**Smart Farmer Market Linkage and Price Discovery Platform**

Minor project, Department of CSE, Acropolis Institute of Technology and Research (AITR), Indore.
Team: Harsh Yadav, Dhruv Chourey, Devanshu Shukla. Guide: Dr Leeladhar Chourasiya.

AgriLink helps farmers and FPOs in Madhya Pradesh see mandi prices, a 7-day price forecast and the
mandi that pays most after transport. Buyers bid directly on farmers' produce lots. An accepted bid
becomes an order that both sides can follow. The pilot covers 5 crops and 8 mandis.

> Keep your existing Atlas data. The demo seed and admin reset delete stored data.

## Tech stack

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 3, Chart.js, GSAP, Lenis, Three.js, lucide-react |
| Backend | Node.js, Express 5, Mongoose, JWT (HS256), bcrypt, zod, node-cron, express-rate-limit, helmet, cors, morgan |
| Database | MongoDB Atlas, database `agrilink_db` |
| External | OSRM road distance; data.gov.in Agmarknet prices (needs an API key) |
| Testing | Jest, Supertest, mongodb-memory-server, Postman |
| Forecasting | Python 3.11, FastAPI, XGBoost, TensorFlow/Keras LSTM, PyTest |

## Folder map

```
agrilink/
├── package.json        "dev:all" (ML, backend and frontend)
├── CLAUDE.md           full specification
├── backend/
│   ├── src/            server, routes, controllers, services, models, price sync job
│   ├── scripts/        seed and demo reset
│   └── tests/          Jest + Supertest
├── frontend/
│   └── src/            pages, components, lib (API client, store, sample data)
├── postman/            collection and environment
└── ml/                 training, evaluation and FastAPI
```

## Setup

You need **Node.js 20.19+ or 22.12+** and a MongoDB Atlas account.

### 1. MongoDB Atlas

1. Create a cluster (the free tier is enough). The app needs a replica set for transactions, which
   Atlas provides.
2. **Database Access:** add a database user with a password.
3. **Network Access:** allow your current IP address.
4. **Connect → Drivers:** copy the connection string.

### 2. Environment files

Copy an example only when the matching environment file is missing.

```
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

In `backend/.env` set:

- `MONGODB_URI`: your Atlas string, with `/agrilink_db` before the `?`. URL-encode special characters
  in the password (`@` is `%40`, `#` is `%23`).
- `JWT_SECRET`: at least 32 random characters. To make one:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

For live prices, also set `DATA_GOV_API_KEY` (from **My Account** on [data.gov.in](https://data.gov.in)).

The other values work as they are. Never commit a `.env` file.

### 3. Install

From the `agrilink/` folder:

```
npm install
npm install --prefix backend
npm install --prefix frontend
```

### 4. Set up and train the ML service

Run these from the project root in a Conda-enabled terminal.

```powershell
conda create -n agrilink-ml python=3.11 -y
conda activate agrilink-ml
python -m pip install -r ml/requirements.txt
python -m ml.train
python -m pytest ml/tests
```

Training reads `backend/data/agmarknet_history_long.csv` and writes local model files to
`ml/artifacts/`, along with [metrics](ml/metrics.json) and the [results table](ml/RESULTS.md).
Use `python -m ml.train --data path/to/history.csv` to train from another local file with the
same columns and evaluation dates. See the [ML explainer](ml/EXPLAINER.md) for the evaluation and viva questions.

In `backend/.env` set:

```dotenv
ML_ENABLED=true
ML_SERVICE_URL=http://127.0.0.1:8000
```

## Start

Run all three processes from the project root.

```powershell
conda activate agrilink-ml
npm run dev:all
```

Run the services separately with these commands in three terminals at the project root.

```powershell
conda activate agrilink-ml
npm run dev:ml
```

```powershell
npm run dev --prefix backend
```

```powershell
npm run dev --prefix frontend -- --strictPort
```

The ML service exposes `GET http://127.0.0.1:8000/health` and `POST /forecast`. The POST
takes `{"mandi":"Indore","commodity":"onion"}`. A direct request uses the latest saved
window for that market and crop. The backend supplies a recent 30-day window from its price
history. Responses include seven daily prices, empirical low/high bands and held-out crop metrics.
Requests time out after three seconds in the backend, which uses `baseline-v0` for a failed
request, an unsupported series or a window too short for ML.

Open http://localhost:5173. The backend only accepts the site on port 5173 (`CORS_ORIGIN`).
`GET http://localhost:4000/health` should return `{ "ok": true, "db": "up" }`.

Other commands:

```
cd backend  && npm test        # in-memory MongoDB, never your Atlas data
cd frontend && npm run build   # static site in frontend/dist
```

If the backend cannot be reached, the website switches to a demo mode with built-in sample data.

## Demo logins

| Role | Sign in with | Password | Seeded as |
|---|---|---|---|
| Farmer | `9827041234` | `farmer123` | Ramesh Patel |
| Buyer | `9893012345` | `buyer123` | Shree Ganesh Traders |
| Admin | `admin@agrilink.in` | `admin123` | AgriLink Admin |

Each login page has a **Use demo account** link. One browser profile holds one sign-in, so use a
private window for the second role.

### 2-minute demo

1. Landing page → scroll through the story → open the app.
2. Farmer: **Use demo account** → Dashboard → switch to **हिं** for Hindi.
3. **New listing** → use the suggested floor → publish.
4. Buyer (private window): Marketplace → bid **below** the floor (rejected), then a valid bid.
5. Farmer: **My listings** → accept the bid → **Orders** → advance the status.

## API summary

Base URL `http://localhost:4000`. JSON only. Send `Authorization: Bearer <token>` (valid 7 days).
Errors look like `{ "error": { "code": "...", "message": "..." } }`. Request bodies and query
parameters are listed in [backend/README.md](backend/README.md).

| Area | Routes | Who |
|---|---|---|
| Health | `GET /health` | public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | public |
| | `GET, PATCH /api/auth/me` | signed in |
| Reference | `GET /api/commodities`, `/api/mandis`, `/api/model` | public |
| Prices | `GET /api/prices/snapshot`, `/latest`, `/history`, `/forecast` | signed in |
| | `POST /api/prices/best-mandi` | farmer, FPO, buyer |
| Listings | `GET /api/listings`, `GET /api/listings/:id` | public |
| | `POST /api/listings`, `PATCH /api/listings/:id`, `GET /api/listings/advisory` | farmer, FPO |
| Bids | `POST /api/listings/:id/bids` | buyer |
| | `POST /api/listings/:id/bids/:bidId/accept` | owning farmer |
| Orders | `GET /api/orders` | farmer, FPO, buyer, admin |
| | `PATCH /api/orders/:id/advance` | farmer or FPO of the order |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/:id/read` | signed in |
| Alerts | `GET, POST /api/alerts`, `PATCH, DELETE /api/alerts/:id` | farmer, FPO, buyer |
| Admin | `GET /api/admin/metrics`, `/model`, `/users`, `/listings`, `/orders`, `/notifications` | admin |
| | `POST /api/admin/sync`, `POST /api/admin/reset-demo`, `PATCH /api/admin/users/:id` | admin |
| | `GET, POST /api/admin/mandis`, `/commodities`; `PATCH .../:slug` | admin |

### Postman

Import both files from `postman/` and select the **AgriLink local** environment. Run a login first;
it stores the token as a collection variable. Run in order, the requests pass ids to each other.
They write test records to your database. The reset request does nothing until you set the
`resetConfirm` variable to `RESET`.

## Known limitations

**Forecast and data**

- Models are evaluated against the last known price and `baseline-v0` using genuine reported targets.
- Sell/hold advice and forecast-based mandi ranking require the active model to beat the
  last-known-price benchmark by more than `ADVICE_MIN_GAIN` MAPE points. The default is zero.
- A fresh sample database has no live forecast. Atlas prices follow the existing daily sync schedule.
  Keep destructive demo commands away from your live database.
- A mandi that reports no price for a crop keeps its last stored price.
- **No forecast** for a mandi and crop until it has 7 consecutive days of real
  prices. So a freshly seeded database shows none.
- While sample and real prices are mixed, the day-on-day change compares the two.

**Messages and accounts**

- **SMS is mocked:** messages are printed to the server console and saved in the `notifications`
  collection. Nothing is sent to a phone.
- Sign-in is mobile number (or email for admin) and password. There is no OTP, verification of the
  phone number, or "forgot password".
- Rate-limit counters and the last sync time are kept in memory and reset when the server restarts.

**Screens**

- Crop photos can be previewed but are not uploaded.
- **Export CSV** on Mandi prices only shows a message.

**Deployment**

- The demo passwords are built into the website (`DEMO_LOGINS` in
  `frontend/src/components/auth.jsx`). Remove them before any real deployment.
- No deployment configuration is included.
- Payments, escrow and logistics booking are out of scope.
