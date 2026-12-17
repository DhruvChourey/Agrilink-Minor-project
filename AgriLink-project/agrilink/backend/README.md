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

### Notifications, alerts, admin

| Method | Route | Who | Query or body |
|---|---|---|---|
| GET | `/api/notifications` | signed in | `channel=SMS\|App` |
| PATCH | `/api/notifications/:id/read` | signed in | |
| GET, POST | `/api/alerts` | farmer, FPO, buyer | `{ commodity, mandi, op: ">" or "<", price }` |
| PATCH, DELETE | `/api/alerts/:id` | owner | any of the above, or `{ on }` |
| POST | `/api/admin/sync` | admin | |

## Prices, forecast and SMS

- **Sync:** runs daily at 06:00 IST. With `DATA_GOV_API_KEY` empty it fetches nothing; alerts are
  still checked against the stored prices.
- **Forecast:** `baseline-v0`, a 7 day moving average carried along the 14 day trend, with a
  low/high band. `trend` is `hold` above +3% over 7 days, else `sell`.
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
