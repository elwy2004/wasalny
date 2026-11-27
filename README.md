# WASALNY — وصلني

**كل الطرق توصلك · Every Route Takes You There**

Live: **https://wasalny-delta.vercel.app** (admin at `/admin`)

A bilingual (Arabic-first, full RTL) journey planner for Cairo's public transport. Enter a start and destination; WASALNY combines metro, microbus, bus and walking, then shows total fare, duration, transfers, walking, waiting, a colour-coded map and step-by-step directions.

## Run it

```bash
cp .env.example .env.local   # set JWT_SECRET (32+ chars) and ADMIN_PASSWORD
npm install
npm run dev                  # http://localhost:3250
npm test                     # routing + fare engine tests
```

The database is PostgreSQL everywhere. Locally, with no `DATABASE_URL`, it runs embedded [PGlite](https://pglite.dev) stored in `data/pglite/`, so you don't need to install a server. It is created and seeded on the first request. `npm run reset-db` wipes it (stop the dev server first). The admin account comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` at seed time.

`scripts/smoke.sh <base-url>` runs 20 end-to-end API checks (needs `ADMIN_EMAIL` / `ADMIN_PASSWORD` in the environment).

## Deployment

- **Vercel** project `elwy1/wasalny`, functions pinned to Frankfurt (`vercel.json`). Deploy with `npx vercel@latest deploy --prod --yes --scope elwy1`.
- **Database:** Neon Postgres `wasalny-db` (free plan, Frankfurt), connected through the Vercel Marketplace, which provides `DATABASE_URL`. On first boot the app creates the schema and seeds it under an advisory lock.
- **Production secrets** (`JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) are Vercel env vars. The production admin login is kept locally in `.secrets/production-admin.txt` (ignored by git and Vercel).
- **Caching across instances:** admin edits bump `app_meta.network_version`, so every server instance reloads the routing graph on its next request.
- **Not yet production-grade:** the rate limiter is in-memory per instance, so move it to Redis/Upstash before real traffic.

## Rider features

- **Journey search** (metro + surveyed buses and microbuses + walking): recommended, cheapest, fastest, fewest transfers and least walking options. Filters for mode, budget and women-only carriages.
- **Departure time:** "Leave now" (Cairo time) or pick a time. Cards and steps show clock times. A line outside its published hours (the metro, estimated 05:00–00:00) is flagged "not running" and ranked last. Lines with no published hours get a "may not run this late" caution between midnight and 05:30.
- **Live trip mode:** "Start trip" on any journey follows GPS, highlights the current step, counts stops left, and vibrates and notifies before the stop to get off. It keeps the screen awake where supported. Works for journeys saved offline.
- **Metro fare calculator + network map** (Explore → Metro): any two stations → ticket price, stations travelled, line changes and time, using the same fare engine as search.
- **Arrive by:** plan backwards from the time you need to be there. Each option shows when to leave.
- **Live rider reports:** on every ride step, riders can tap Crowded / Delayed / Not running / Running normally. Taps show to everyone for 2 hours with counts and "X min ago", always labelled "not verified". They are rate-limited per device and kept for 7 days (`live_reports` table, `/api/live`).
- **Popular destinations** on the home screen: one tap plans from your current location to a landmark or hub (from the `places` table).
- **Dark mode:** follows the phone by default. Profile → Appearance cycles Match phone / Light / Dark. A head script applies it before first paint.
- **Arabic names for all 1,301 surveyed stops** and their route names (`data/tfc-stop-names-ar.json`, translated by WASALNY, unverified). Correct any name in Admin → Stations; the migration never overwrites an edited name.
- **Service alerts** on the home screen. Alerts on a line in your saved routes are flagged (when disruption alerts are on in your profile).
- Directions with vehicle type, boarding and alighting stops, direction of travel, waits and per-leg fare confidence. Share links, favourites, offline copies, Arabic/English with RTL, and fare and route reports from riders.

## What is real and what is demo

| Data | Status | Source |
|---|---|---|
| Cairo Metro Lines 1–3: 84 stations, coordinates, order, interchanges, opening dates | **Verified** | Wikidata (CC0), queried 2026-11-03 |
| Metro fares: 10 / 12 / 15 / 20 EGP for up to 9 / 16 / 23 / 39 stations | **Verified**, effective 27 Mar 2026 | [Egyptian Streets](https://egyptianstreets.com/2026/03/27/egypt-raises-train-and-metro-ticket-prices-starting-today/) |
| East Nile Monorail fares and hours | **Verified** (info only, not routed: no station coordinates) | [Egyptian Streets](https://egyptianstreets.com/2026/05/09/egypt-announced-monorail-ticket-prices/) |
| Metro operating hours (05:00–00:00), headways, travel speeds | **Estimated** | Shown as estimated in the UI |
| LRT, BRT | **Unverified**, info only | Current LRT fares couldn't be confirmed |
| 1,780 bus and microbus route-directions (1,011 routes: CTA, CTA minibus, Mwasalat Misr, Green Bus, microbus, tomnaya, box, cooperative), 2,930 stops with official Arabic names, surveyed travel times and **time-of-day headways** | **Unverified**: fieldwork 2019–2023, published Sep 2025 | [Transport for Cairo, GTFS for Public Road-Transport](https://data.transportforcairo.com/documents/88/link), **CC BY-NC-SA** (as listed by the Mobility Database; the portal lists none) |
| East Nile Monorail: 22 stations in order, hours 06:00–19:50, fares 20/40/55/80 EGP | **Verified** (full line open since June 2026) | Stations: [OpenStreetMap](https://www.openstreetmap.org/relation/13186211) (ODbL); fares and hours: Ministry of Transport |
| Metro hours (e.g. Line 1 05:15–23:40) | **Verified**, winter timetable from 29 Oct 2026 | [Ahram Online](https://english.ahram.org.eg/NewsContentP/1/581160/Egypt/Egypt-announces-metro,-LRT-and-monorail-schedules-.aspx) |
| CTA bus fares: 13 EGP regular (AC 25; card riders 8/5 since 15 Jul 2026); CTA minibus 19 EGP; Giza Square ↔ 6th of October microbus 19 EGP | **Estimated**: official tariffs (10 Mar 2026) applied to surveyed routes | Cairo and Giza governorates; fuel prices frozen to 31 Dec 2026 |
| BRT (phase 2 since 26 Sep 2026) and LRT | Information only | Not routable until station order and locations are published |
| Other microbus and minibus fares | **Unknown** | Enter them in Admin → Fares |

**Licence note:** the Transport for Cairo data is non-commercial and share-alike (CC BY-NC-SA). WASALNY may use it while it stays free. Before monetising, get a licence from Transport for Cairo or replace those routes. Required credit: "Transport for Cairo (TfC)". It appears on the Data sources page (`/data`), in the app footer and on the Explore pages.

**Adding fares you know:** Admin → Fares → "Route fares" lists every line (both directions in one row), filtered to missing fares. Type a fare and press Enter, or tick several lines and set them at once. The "Where these fares come from" and "Confidence" fields are saved with each fare. Riders can report a fare from any unknown-fare step; in Admin → Reports, "Apply X EGP" sets it on that line (both directions) and accepts the report.

**Adding routes you know:** in `/admin` → Routes → Add route, click stops on the map in riding order. Clicking empty map creates a new stop there. Tick "One way only" for routes that don't return the same way.

**Keeping data current:** `src/lib/freshness.ts` lists every dataset with its as-of date, re-check interval and known change dates (fuel-price freeze ends 31 Dec 2026; summer-time timetable in late April). A daily Vercel cron (`/api/cron/freshness`, needs `CRON_SECRET`) checks the Transport for Cairo portal for a newer feed, Wikidata for new metro stations and OpenStreetMap for monorail changes. Results show in Admin → Data freshness, where admins also mark datasets as re-checked. Riders see the same as-of dates on `/data`. To refresh the road network from a new TfC feed: `python3 -I scripts/import-tfc-gtfs.py <unzipped-feed> data/tfc-gtfs.json <url>` and add a migration.

**Data migrations:** `src/lib/db/migrations.ts` runs once per database at boot (recorded in `app_meta`). That's how the survey import and the removal of the old demo routes reached production.

Every route, station and fare carries `data_source`, `verification_status` (verified / community / estimated / unverified) and `last_verified`. The UI shows these as confidence chips plus "fares last verified" dates. Riders can also submit missing routes and fares through the in-app report form; admins review them and then publish.

## Architecture

```
src/
  lib/routing/        Pure TypeScript routing engine (no DB, fully unit-tested)
    search.ts         Dijkstra over a state graph: at-stop / on-board(route, idx, dir) / origin / destination
    planner.ts        Runs 4 cost profiles (fastest, cheapest, fewest transfers, least walking) + route-banning
                      alternatives, dedupes, filters by budget/modes/women-only carriage, assigns badges
    fares.ts          Per-leg pricing: flat fares, and band fares where consecutive metro legs share one ticket
    journey.ts        Path → user-facing legs (walks merged, rides grouped), totals, confidence, convenience
  lib/db/             Postgres schema, driver (pg on Neon / PGlite locally, `?` placeholders), seed
  lib/server/         API envelope + errors + rate limit, JWT auth (httpOnly cookie), network cache, geocoding
  app/api/            REST endpoints (public, /me, /admin)
  app/                Screens: home (+splash), plan, journey, explore, nearby, profile, report, saved, admin
data/                 metro.json (Wikidata), tfc-2018.json (Transport for Cairo survey), places.json
```

**How routing works:** each route is a stop sequence that can be ridden in both directions. Boarding costs the expected wait, a transfer penalty and the profile's weight on fares. Interchanges between lines in the same fare group (metro) are in-station transfers with no new ticket. Origin and destination link on foot to stops within 1.5 km, falling back to the 3 nearest. Journeys are recomputed per request; on this network each search takes a few milliseconds.

**Search:** local landmarks and metro stations come first. Anything else falls back to OpenStreetMap Nominatim, bounded to Greater Cairo.

**Offline:** a service worker (production only) caches the app shell. "Save offline" keeps full journeys in the device's storage, and `/saved` opens them without a connection.

## API (all responses `{ success, data?, error? }`)

- `POST /api/plan` `{from, to, modes?, budget?, womenCarOnly?}` → journeys, stop names, active alerts
- `GET /api/places?q=` · `GET /api/nearby?lat&lng&radius` · `GET /api/explore?type=&q=` · `GET /api/routes/:id` · `GET /api/stations/:id` · `GET /api/alerts`
- `POST /api/auth/{register,login,logout}` · `GET|PATCH /api/auth/me`
- `/api/me/{favorites,history,locations}`
- `POST /api/reports` (wrong info, fare change, new route, disruption)
- Admin: `/api/admin/{routes,stations,fares,reports,alerts,analytics}`

## Production path

The spec suggests Flutter + NestJS + PostgreSQL/PostGIS + Redis. This MVP is a mobile-first web app (PWA) because none of that tooling is installed here, and a PWA is the fastest way to reach phones. The parts are designed to carry over:

- **PostGIS:** the schema (`lib/db/schema.ts`) is already Postgres. Swap `lat/lng` for `geography(Point)` with a GiST index and replace `nearbyStops` with `ST_DWithin`.
- **Redis:** replace the in-memory rate limiter (`lib/server/api.ts`) and network cache (`network-store.ts`) when running more than one instance.
- **Flutter:** the REST API is client-agnostic. The routing engine has no framework imports and can also run on-device for offline planning.
- **GTFS:** loading a GTFS feed means mapping `stops.txt` → `stations`, `trips/stop_times` → `routes/route_stops`, `fare_*` → `fares`.
