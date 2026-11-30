# HANDY GRID frontend

React **JavaScript** (no TypeScript) + **Vite 8** + **Bootstrap 5.3** (Sass-customised,
light and dark via `data-bs-theme`). SPA for the LocalLink platform; the user-facing
brand is **HANDY GRID** (strings live in `src/app/brand.js`).

Shared contract for all ten developers: design tokens (`src/styles/tokens.scss`),
base form primitives (`src/components/forms/`), the API client
(`src/services/apiClient.js`), and the docs in `docs/frontend/` — especially
`decisions.md` (ADRs — read before changing anything listed there).

## Quick start

```bash
npm install          # install deps (also generates public/mockServiceWorker.js — see below)
cp .env.example .env.local
npm run dev          # http://localhost:5173
```

Mocks (MSW) are **on in dev** while the backend is not ready: `VITE_USE_MOCKS=true` is
the default. Point `VITE_API_BASE_URL` at the backend and set
`VITE_USE_MOCKS=false` when it lands. The Vite dev proxy forwards `/api/v1` to
`http://localhost:8080` (`vite.config.js`).

> First run after `npm install`: run `npx msw init public/ --save` once if
> `public/mockServiceWorker.js` is missing (it is normally committed).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (proxy to the local backend) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the built bundle locally (smoke only — not a prod server) |
| `npm test` | Unit/component tests (Vitest + RTL + MSW, jsdom) |
| `npm run test:watch` | Same, in watch mode |
| `npm run test:e2e` | Playwright journeys (`npx playwright install` once first) |
| `npm run lint` | ESLint (flat config) |

All scripts are IntelliJ-friendly. `.env*` files are never committed; only
`.env.example` is.

## Structure (blueprint 7.1 + the logged deviations)

```text
src/
  app/         brand.js (all brand strings), config.js (env)
  components/  shared base: BrandMark, ThemeToggle, forms/ primitives
  context/     AuthContext.jsx (status/user/login/logout/refreshSession)
  features/    auth/ (tokenStore, roles helpers, SessionSplash; screens in PR #3+)
  hooks/       useTheme
  layouts/     AppLayout (portal shells build on this — PR #7); AuthLayout
               (split-screen auth composition)
  pages/       dev/ showcase; auth/ (login, status), errors/ (401/403/404/500);
               customer/ provider/ admin/ (PR #7+)
  routes/      index.jsx router, guards.jsx (protected routes); per-portal
               registries land in PR #7 (append-only)
  services/    apiClient.js (the ONLY transport), authService.js, authRefresh.js
               (single-flight refresh), mocks/ (MSW, dev-only)
  styles/      tokens.scss (the 3-layer --hg- contract), theme.scss (Bootstrap), app.scss
  utils/       errors.js (ApiError normalisation)
main.jsx       (Vite requires .jsx, not main.js — logged deviation)
```

## Extending

- **A new page**: add the route entry in the portal's registry file (PR #7 creates
  `routes/customerRoutes.jsx` etc., append-only — never edit shared layouts for nav).
- **A colour**: change it in `tokens.scss` (semantic layer) only. Palette changes
  regenerate both the OKLCH tokens and the hex Sass overrides in `theme.scss` — keep
  them in sync and re-run the WCAG contrast check.
- **An API call**: add a function in a `services/` module using `apiClient`; never
  fetch directly, never store tokens anywhere.
- **A component**: built on Bootstrap classes + `--hg-` tokens; no other UI framework.

## Evidence scripts

- `node scripts/capture-evidence.mjs` — screenshots the showcase at 375/1280 in
  light and dark (needs the preview server running).
- `node scripts/check-computed-styles.mjs` — asserts the rendered page uses the
  exact token palette in both themes (no eyeballs required).
- `node scripts/audit-touch-targets.mjs` — every interactive element ≥ 44 px at
  375 px (needs the dev server).
- `node scripts/audit-overflow.mjs` — no horizontal overflow at 375/1280 px on
  every screen (needs the dev server).
- `node scripts/measure-performance.mjs` — LCP/CLS/INP + font timing under
  Lighthouse slow-4G + 4× CPU, 3 cold runs, medians (needs the PRODUCTION
  preview server; numbers land in `../docs/frontend/auth-performance-report.md`).

## Auth (PR #3: login, logout, error screens)

`AuthProvider` wraps the router: boot restore runs app-wide (refresh + `GET /users/me`);
status starts `restoring` (guards render the splash), then `authenticated` or
`unauthenticated`. The access token lives in memory only (`features/auth/tokenStore`);
the refresh cookie is httpOnly and never seen by the client. A 401 triggers a
single-flight refresh + one retry (`services/authRefresh`); login/refresh/logout are
exempt so a wrong password never loops. Guards in `routes/guards.jsx` deny by default
and sanitise `?returnTo` to same-origin relative paths (ADR-011/012 in
`../docs/frontend/decisions.md`).

Screens (PR #3): `/auth/login` (split-screen composition, E.164 phone normalisation,
neutral wrong-credentials copy, live Retry-After countdown, account-status routing),
`/auth/status/:state`, the designed `/401` `/403` `/404`, and sign-out from the
temporary portal placeholder — including cross-tab logout (`services/authChannel.js`).

Screens (PR #4): `/auth/register` (customer) and `/auth/register/provider` (2-step
wizard with its own kente-gold accent): shared account step (names, email, GH phone
with as-you-type formatting, password + live checklist, consent), provider basics
step (type, display name, business name for BUSINESS, headline, years of
experience), an error summary that takes focus and links to fields, and the shared
429 countdown (`features/auth/authLimits.js`). `/auth/verify` (PR #5) and
`/auth/forgot-password` (PR #6) are honest ComingSoon placeholders, as are `/terms`
and `/privacy` until the content task lands them.

Screens (PR #5): `/auth/verify` — the real OTP screen on `/auth/verify?purpose=…&channel=…`
(one component, five purposes; EMAIL in v1, channel-agnostic): 6 boxes with paste support,
auto-advance and backstep, `autocomplete="one-time-code"`, auto-submit on the sixth digit,
a wrong-code shake that respects reduced motion, and a success check draw. Register never
logs in: REGISTRATION success ends at `/auth/login?verified=1` with one calm verified
line. 409 is the already-verified dead-end; 410 is the expired-code recovery; resend
arms its cooldown from the server's `retryAfterSeconds`; a direct visit without a target
gets the honest entry-point fallback (no deep links in v1 — grill Q21). A PENDING login
is a `403 ACCOUNT_PENDING` with no session (Q-6, ADR-015): login routes to the gate.

Mock dev codes (PR #5, `services/mocks/handlers.js`): `123456` verifies a fresh
registration; `000000` simulates an expired code; the seeded identities are
already-verified (409). The register → verify → login journey is real: register stores a
PENDING user (password in a mock-only stash, never in a response), verification flips
them to ACTIVE, and login accepts the registered password. The journey store persists to
localStorage so full page loads keep it (`resetMockRegistered()` is the test seam).
Evidence script: `node scripts/capture-verify-evidence.mjs` (needs the dev server —
mocks are dev-only per ADR-005).

Password recovery (PR #6): `/auth/forgot-password` (one field; the SAME neutral
confirmation whether or not the account exists — no enumeration, and the 429 cooldown is
per email regardless of existence) and `/auth/reset-password?token=…` (the token is read
once and stripped from the address bar + history via `history.replaceState`; the route
pins `Referrer-Policy: no-referrer` via a document meta while mounted; new password +
the live checklist; 410 = the recovery dead-end with distinct expired-vs-invalid copy;
204 = check draw → `/auth/login?reset=1`, local token dropped since the API revokes all
sessions). Dev tokens: `reset-valid-token` (bound to demo@handygrid.test, ONE use — a
reset really changes that account's password) and `reset-expired-token`; anything else
is INVALID/USED.

Portal shells (PR #7): `/app` (customer), `/provider` (with the verification-status
banner for any non-`APPROVED` status), `/admin` (ADMIN or SUPER_ADMIN; SUPER_ADMIN
wears the elevated badge in the account menu). Every portal is registry-driven —
`src/routes/{customer,provider,admin}Routes.jsx` is append-only data (`entry(path,
label, order, lazy)` returns the frozen shape): nav order, nav labels and route
children all derive from the registry, so a new page is ONE appended entry (the
`registries.test.js` contract keeps it honest). Route children arrive lazily via
react-router's `patchRoutesOnNavigation` (fog-of-war): eager JS stays 149.61 KB
gzip ≤ the 150 KB budget (ADR-017). The account menu carries the identity, the role
switcher (dual-role users), and sign-out (revokes + broadcasts to every tab).

Additional mock identities (PR #7): `admin@handygrid.test` (ADMIN) and
`superadmin@handygrid.test` (SUPER_ADMIN), same password `Password123!` — the mock
now tracks WHO is signed in for `/users/me` (sign-in order matters: the mock
identity follows the last login).

`npm run dev` then `node scripts/capture-pr-007.mjs` signs in per identity,
screenshots all three portals at 375/1280 × light/dark, and asserts the shell
computed styles (active pill = primary green, badge = kente gold, banner tint) in
both themes.

Account area (PR #8): `/app/account` is a registry-driven sub-tree — `accountSurfaces.js`
is the account slice's own append-only sub-registry (Overview, Details, Security,
Addresses, Sessions, Notifications; the layout renders its sub-nav from the same
`PortalNav`). Details carries photo upload (client-side crop → 256 px JPEG ≤2 MB,
server re-validates), names, and email/phone change THROUGH the same OTP component
the verification screens use (inline in the authed area; the GuestOnly
`/auth/verify` route stays for unauthenticated flows). Addresses use the API's
region/city lists (`GET /regions`, `GET /regions/{id}/cities` — never hard-coded);
sessions show the current marker + revoke-one/others; deactivate needs password
re-auth and lands on the designed DEACTIVATED screen. `/app/profile-setup` is the
skippable post-verification wizard (route-only: registry `nav: null`), nudged from
the customer home by the completeness indicator (one pure source:
`features/account/completeness.js`).

The mock now carries MUTABLE per-account state (`services/mocks/accountStore.js`):
name/photo/email changes persist to `/users/me`; email change re-keys the account
(login follows the new email); addresses + notification preferences persist; all
flagged mock-only until Swagger (api-needs A-14/A-15).

`npm run dev` then `node scripts/capture-pr-008.mjs` signs in, walks the account
surfaces + wizard, screenshots them (375/1280 × light/dark) and asserts the account
chrome's computed styles in both themes.

Phone handling (PR #4): `libphonenumber-js` core build + a GENERATED Ghana-only
metadata object (`scripts/generate-gh-metadata.mjs` → `features/auth/ghPhoneMetadata.js`,
~0.2 kB instead of the all-country set). Re-run the generator after any
libphonenumber-js upgrade — `phone.test.js` pins the parsing behaviour and catches
schema drift.

Mock credentials (dev only; see `src/services/mocks/handlers.js`):
`demo@handygrid.test` (ACTIVE customer), `provider@handygrid.test` (customer +
provider), `pending@handygrid.test` (PENDING), `suspended@handygrid.test` (SUSPENDED),
`challenge@handygrid.test` (202 branch) — all with password `Password123!`. After 3
consecutive failures an identifier gets 429 + a 30s Retry-After. The mock session is
a localStorage flag (`hg_mock_session`) that models the refresh cookie: a fresh
profile starts signed out; login opens the session, logout closes it.

## Auth (delivered — PRs #0–#9)

All nine slices shipped and verified (`../docs/frontend/auth-tasks.md`: session
core, login, registration, verification, password reset, role shells, profile
setup + account, hardening). Token strategy held: access token in memory only,
refresh as an httpOnly cookie (ADR-002). Everything runs against MSW mocks
(ADR-005) — every API assumption is recorded in `auth-api-needs.md`, and the
live-API pass is a ready-to-run runbook: `auth-integration-checklist.md`.

PR #9 audits and their standing bars: `e2e/a11y.spec.js` (axe on every screen,
2 viewports), `e2e/hardening.spec.js` (keyboard-only journey, no-console-error
walk, reduced-motion collapse), the evidence scripts above, and the reports:
`auth-security-review.md`, `auth-ui-review.md` (6-pillar),
`auth-performance-report.md`. Decisions: `decisions.md` (ADR-001–019).
