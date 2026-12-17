# AgriLink — frontend prototype

Default palette: Teal harvest — deep teal `#0B4F5C`, mango `#FFB020`, coral `#FF7A59`.

**Customize panel** (round palette button, bottom-right on every page): switch between 5 colour themes (Teal harvest, Midnight lime, Soil and saffron, Sky and wheat, Field green), light/dark mode, and toggle effects (glass panels, moving background, 3D glow, custom cursor). Themes are CSS variables in `src/index.css` (`[data-palette=…]`), so adding a new one is one block of values.

Multi-page React frontend for **AgriLink: Smart Farmer Market Linkage and Price Discovery Platform** (minor project, Dept. of CSE, AITR Indore).

Once signed in, every screen reads and writes through the Express backend in `../backend`. The sample data in `src/lib/data.js` is only used when `VITE_DEMO=true` or the server cannot be reached.

Price history is mostly seeded sample data (the data.gov.in sync adds real prices a day at a time), and the forecast is **baseline-v0 (placeholder) - XGBoost + LSTM ensemble planned**.

## Run it

Start the backend first (`cd ../backend && npm run dev`, port 4000). Settings are in `.env` (see `.env.example`). The backend only accepts the site on port 5173.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/
```

## Stack

| Concern | Library |
| --- | --- |
| UI | React 19 + Vite, Tailwind CSS 3 |
| Animation | GSAP 3 + ScrollTrigger + SplitText (pinned story, horizontal scroll, masked heading reveals, velocity marquee, intro loader, page curtains, magnetic buttons, custom cursor), Lenis smooth scroll |
| 3D | Three.js — golden-hour farmland with rising mandi pins, price routes, drifting dust, sky haze, and post-processing (bloom + film grain/vignette) |
| Charts | Chart.js via react-chartjs-2 (as in the report) |
| Icons / type | lucide-react, Geist + Noto Sans Devanagari (self-hosted via @fontsource) |

## Pages (hash routes)

| Route | Screen | Report figure it fills |
| --- | --- | --- |
| `#` | Landing page — 3D hero, problem story, how it works, comparison, roles | — |
| `#platform` | Architecture, ML model, best-mandi rule, collections, REST API, 12-week plan | Ch. 3 |
| `#login` | Sign-in chooser: Farmer/FPO, Buyer, Admin | — |
| `#login-farmer` | Farmer/FPO sign in + register (password, Hindi/English, individual or FPO, farm profile) | Fig 4-9, 4-10 |
| `#login-buyer` | Buyer sign in + business registration (password, business type, GSTIN check, crops) | Fig 4-9, 4-10 |
| `#login-admin` | Admin email + password (no self sign-up) | — |
| `#dashboard` | Farmer dashboard: today's price, 7-day forecast, best mandi, bids, SMS toggle | Fig 4-11, 4-12 (Hindi toggle) |
| `#prices` | Mandi prices explorer, compare mandis, forecast table, model metrics | Fig 4-13 |
| `#best-mandi` | Transport-adjusted ranking, route map, vehicle/quantity controls | Fig 4-15 |
| `#new-listing` | Listing form with floor-price advisory and photo upload | Fig 4-14, 4-16 |
| `#listings` | Farmer bid review and accept | Fig 4-19 |
| `#market` | Buyer marketplace, filters, bid modal with floor-price guard | Fig 4-17, 4-18 |
| `#orders` | Order timeline + SMS log | Fig 4-20 |
| `#alerts` | Price alerts and notification history | — |
| `#admin` | Ingestion health, trades, MAPE by crop, mandi/commodity/user tables | Fig 4-21, 4-22 |

**Interface:** the sidebar stays hidden until you press the ☰ button (top left), which morphs into ✕ to close it again — on desktop it pushes the page over, on mobile it slides over a blurred backdrop (Esc or a tap outside also closes it); panels use frosted-glass styling over slowly drifting colour fields; the sun/moon button switches light and dark mode on every page; **Log out** is in the sidebar, the role menu and the website header, with one confirmation dialog.

Demo accounts (also behind **Use demo account** on each login page): farmer `9827041234` / `farmer123`, buyer `9893012345` / `buyer123`, admin `admin@agrilink.in` / `admin123`. **Admin → Reset demo data** restores the seeded database.

## Demo script (about 2 minutes)

Use a normal window for the farmer and a private window for the buyer, so both stay signed in.

1. Landing page → scroll through the story → **Open the app**.
2. Farmer: **Use demo account** → Dashboard → switch to **हिं** to show bilingual UI.
3. **New listing** → *Use suggested floor* → Publish.
4. Buyer (private window): Marketplace → bid **below** the floor (rejected) then a valid bid.
5. Farmer: My listings → **Accept bid** → Orders → advance the status.

## Folder map

```
src/
  lib/        api.js (backend calls), live.js (API → screen shapes), store.jsx, data.js (sample data + best-mandi rule), i18n.js, router.js
  three/      FieldScene.jsx (Three.js hero)
  components/ AppShell, Site (nav/footer/Lenis), PriceChart, Modal, Toast, ui
  pages/      Landing, Platform, auth/* (chooser + 3 role logins), app/* (9 console pages)
  components/auth.jsx  shared sign-in pieces (layout, phone and password inputs, steps, demo logins)
```

The demo logins are compiled into the website. Remove `DEMO_LOGINS` from `components/auth.jsx` before any real deployment.
