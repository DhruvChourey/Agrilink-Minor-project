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
