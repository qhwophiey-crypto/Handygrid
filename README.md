# HandyGrid
A Ghanaian marketplace connecting customers with trusted local service providers

This repository is the central monorepo for the HandyGrid application: the React
frontend, the Spring Boot backend, and their shared documentation run from here.

## Repository layout

```
.
├── frontend/            # React 19 + Vite 8 + Bootstrap 5 (Axios, STOMP over WebSocket, MSW mocks)
├── dashboard-ts/        # Standalone root TS/React customer dashboard from the frontend repo (separate Vite app)
├── backend/             # Java 21 + Spring Boot 3.x (JWT auth, Flyway, MySQL 8, WebSocket/STOMP)
├── docs/                # Product blueprint, data-flow diagram, reference SQL schema
├── docker-compose.yml   # Local MySQL 8 for development
└── README.md
```

## Prerequisites

- Java 21 (Temurin or equivalent)
- Node.js 18+ and npm
- MySQL 8 running locally, **or** Docker (for `docker compose up -d`)

## Quick start

### 1. Start MySQL (skip if you already have a local MySQL 8)

```bash
docker compose up -d
```

The compose file creates a `handygrid_db` database. Configure the connection the
backend uses with the environment variables below (they all have safe local
defaults; only `DB_USERNAME` / `DB_PASSWORD` usually need to match your container).

### 2. Run the backend

```bash
cd backend
./gradlew bootRun          # starts on http://localhost:8080
```

Run the unit test suite with `./gradlew clean test`. MySQL-backed integration
tests are opt-in: `./gradlew test -Dhandygrid.it.mysql=true`.

Swagger UI: <http://localhost:8080/swagger-ui.html>

### 3. Run the frontend

```bash
cd frontend
npm install
npm run dev                # starts on http://localhost:5173
```

`npm run build` produces the production bundle.

To run the UI against the **real backend** (the default; MSW mocks are opt-in):

1. Start the backend — MySQL via `docker compose up -d`, or the zero-setup
   in-memory H2 profile: `cd backend && ./gradlew bootRun --args="--spring.profiles.active=local"`.
   The local profile seeds demo regions/cities, categories, a demo provider
   (`provider@handygrid.gh` / `Provider123!`) with published listings, plus the
   admin seed (`admin@handygrid.gh` / `AdminPassword123`).
2. The Vite dev proxy forwards `/api/v1` to `localhost:8080`. You do not need
   a `.env.local` setting to disable mocks; set `VITE_USE_MOCKS=true` only when
   you deliberately want mock data. If port 8080 is taken
   (e.g. by Laragon), run the backend on another port and start Vite with
   `$env:HANDYGRID_BACKEND_URL="http://localhost:8081"`.
3. Run `npm run dev`, then register/login in the UI. The backend exposes the
   frontend's `/api/v1` contract (auth + cookie refresh, account, addresses,
   geography, catalog search, health) via its `apiv1` adapter package.
   Registration sends a real 6-digit OTP code by email when SMTP is
   configured (`MAIL_*` env vars — see `backend/.env.example`); on the
   `local` profile the code is printed in the backend console instead, so
   grab it from the log to complete verification. Password-reset links work
   the same way. Phone/SMS codes remain a demo stub.

## Environment variables

Secrets are never committed. Everything is provided through environment
variables (see `backend/.env.example` and `frontend/.env.example`).

Backend (`backend`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `DB_HOST` / `DB_PORT` / `DB_NAME` | `localhost` / `3306` / `handygrid_db` | MySQL connection |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / (empty) | MySQL credentials |
| `JWT_SECRET` | placeholder | **Set a strong 256-bit secret in any real environment** |
| `JWT_EXPIRATION_MS` / `JWT_REFRESH_EXPIRATION_MS` | 24h / 7d | Token lifetimes |
| `PAYSTACK_SECRET_KEY`, `CLOUDINARY_*`, `GOOGLE_MAPS_API_KEY` | (empty) | Optional integrations |

Frontend (`frontend`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | REST API base URL (Axios); Vite dev-proxies to `localhost:8080` |
| `VITE_USE_MOCKS` | `false` | Set to `true` to explicitly enable MSW mock handlers in development |
| `VITE_WS_URL` | `http://localhost:8080/ws` | STOMP WebSocket endpoint (SockJS) |

CORS for `http://localhost:5173` is already enabled in the backend
(`CorsConfig`), and the STOMP endpoint at `/ws` authenticates on CONNECT with
the same JWT (see `WebSocketConfig`).

## Integration status

Synced 2026-12-12 from the standalone repositories:

- **Backend** (`HandGrid---Backend` @ `8d62315`): booking, messaging, calls,
  payments, wallet, tracking, plus the completed location-management,
  provider-management and paginated user-search modules. Flyway migrations
  are reconciled through V16 — **use a fresh database** (or repair Flyway
  history) if your local DB still has the old V9/V10 location migrations.
  JWT + Flyway + WebSocket preserved. Central's machine-path-free
  `gradle.properties` is kept (upstream had re-pinned a developer JDK path).
- **Frontend** (`HandyGrid---Frontend` @ `a2f014c`, nested `frontend/` app):
  React 19 + Vite 8 team architecture — complete auth frontend v2
  (token store, single-flight refresh, route guards), Tokyo navy/white admin
  portal at `/admin/*`, service-discovery catalog with MSW handlers, and
  customer account surfaces. `npm test` (249 tests) and `npm run build` pass;
  `npm run lint` currently reports pre-existing unused-import errors carried
  over from upstream.
- **Live wiring**: the backend now also serves the frontend's `/api/v1`
  contract (`com.handygrid.apiv1` adapter: auth with httpOnly-cookie refresh,
  `/users/me`, addresses, regions/cities, sessions, catalog search, health)
  delegating to the existing services — the UI uses the live backend by default; set `VITE_USE_MOCKS=true` only to
  opt into MSW. Admin UI remains mock/demo-backed.
- **OTP delivery (email + SMS)**: registration verification, email-change
  confirmation, phone-change confirmation and password-reset links use real
  6-digit codes (10-minute expiry, 5-attempt limit, 30s resend cooldown)
  delivered over SMTP (`MAIL_*` env vars) or SMS (Hellio/Africa's
  Talking/Twilio via `SMS_PROVIDER` — the verify screen has an
  Email/Text (SMS)/Voice call toggle; Hellio voice calls need no
  registered SMS sender ID). Without a provider configured, the `local` profile logs
  codes to the backend console instead (`app.otp.log-codes`);
  `GET /api/v1/health` reports `mailConfigured`/`smsConfigured`/`otpLogCodes`
  for diagnosis. `backend/run-dev.ps1` prompts securely for Gmail + Hellio
  credentials and launches the backend with real delivery enabled.
- **Dashboard TS app** (`dashboard-ts/`): the separate TypeScript customer
  dashboard that lives at the root of the standalone frontend repo, preserved
  as its own Vite app (`npm run build` = `tsc -b && vite build`).

Next syncs can reuse the same tree-transplant merge approach (see the
`sync base:` / `sync:` commits in history).
