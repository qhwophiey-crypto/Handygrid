# HandyGrid
A Ghanaian marketplace connecting customers with trusted local service providers

This repository is the central monorepo for the HandyGrid application: the React
frontend, the Spring Boot backend, and their shared documentation run from here.

## Repository layout

```
.
├── frontend/            # React 18 + Vite 6 + Bootstrap 5 (Axios, STOMP over WebSocket)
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
| `VITE_API_BASE_URL` | `http://localhost:8080` | REST API base URL (Axios) |
| `VITE_WS_URL` | `ws://localhost:8080/ws` | STOMP WebSocket endpoint |

CORS for `http://localhost:5173` is already enabled in the backend
(`CorsConfig`), and the STOMP endpoint at `/ws` authenticates on CONNECT with
the same JWT (see `WebSocketConfig`).

## Integration status

- Backend: fully integrated from the standalone repository (booking, messaging,
  calls, payments, wallet, tracking) — JWT + Flyway + WebSocket preserved.
- Frontend: UI, routing, and state are integrated. The service layer
  (`frontend/src/services/*`) is still placeholder stubs owned by the frontend
  team; wiring it to `apiClient.js` (this repo) is the remaining work item
  before end-to-end flows work in the browser.
