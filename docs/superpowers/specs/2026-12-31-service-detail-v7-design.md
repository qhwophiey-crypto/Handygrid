# Service Detail v7 Redesign Design

Date: 2026-12-31

## Intent

Extend the existing v7 public design to the service detail page (`/services/:slug`), making it the next premium, mobile-first surface in the public booking funnel. Light mode stays blue and white; dark mode uses navy/blue on near-black. Motion should feel polished and purposeful, inspired by Apple, Stripe, Airbnb, Linear, and Aesop without adding heavy dependencies.

## Scope

- Redesign `frontend/src/pages/public/PublicServicePage.jsx`.
- Add page-scoped styles in `frontend/src/styles/service-detail.scss` and import them from `styles/index.scss`.
- Add focused page components under `frontend/src/components/service-detail/` if they keep the page readable.
- Enrich the catalog response with real provider fields needed for the provider card and public reviews.
- Reuse the existing public reviews API and search API for reviews and related services.
- Update and add tests for backend catalog contract and frontend service detail behavior.
- Preserve accessible names and existing error, loading, not-found, and retry behavior.

## Non-goals

- No inline booking flow or booking modal on the public page.
- No redesign of the already-approved landing, browse, or auth pages.
- No replacement of the signed-in booking destination; signed-in `Book` continues to point to `/dashboard/customers`.
- No fake reviews, fabricated ratings, fake gallery images, or invented provider data.
- No new animation or UI libraries.

## Approaches Considered

### A. Page-first extension (chosen)

Build the service detail page directly on the existing v7 tokens, public chrome, typography, `Reveal`, and motion hooks. Add a small page-specific stylesheet, enrich the catalog DTO with real provider fields, and compose reviews, related services, provider details, and booking card around existing APIs.

Why chosen: keeps the approved v7 system intact, ships one complete surface quickly, and gives proven patterns to reuse on the remaining public pages.

### B. Shared public primitives first

Extract reusable public page primitives before building service detail.

Rejected for now: larger upfront refactor and touches approved landing and browse code earlier than necessary. Patterns can still be extracted once service detail proves them.

### C. Minimal visual reskin

Keep the existing markup and apply lighter styling and motion.

Rejected: does not deliver the premium detail experience or the real provider/reviews enrichment requested.

## Decisions

- Extend the existing v7 design language; do not start a separate visual system.
- Enrich with real data only:
  - Catalog service response adds real provider fields: provider user id, provider profile/display data, rating, review count, and provider summary fields available on `ProviderProfile`.
  - Public reviews load through the existing provider reviews and rating-summary endpoints using the provider user id.
  - Related services load from the existing public search endpoint by category, excluding the current service.
- Guest `Book` goes to `/auth/login?returnTo=/services/:slug`; signed-in `Book` keeps `/dashboard/customers`.
- Motion is premium and purposeful: scroll reveals, subtle media/ambient parallax, hover/press polish, sticky booking rail transitions. Transform/opacity only, mobile-friendly, and disabled under `prefers-reduced-motion`.

## Page Design

- Page sits inside the v7 public header and footer (`AppLayout`), with a dedicated `sv-` visual namespace.
- Top: breadcrumb back to `/services`.
- Hero: category pill, editorial title in display font, provider and location line, summary lead, subtle navy/sky ambient background and restrained reveal.
- Desktop layout: two columns:
  - Main column: overview, description, what is included, provider card, reviews, related services.
  - Sticky booking rail: price, booking type (instant/request), trust points, primary `Book` action, secondary browse link.
- Mobile layout: single column; booking action stays prominent near the top and as a compact sticky bottom action if it does not obscure content; respects safe areas.
- Provider card: real provider name, type, location, headline, years of experience, completed jobs, rating and review count when available; graceful fallback when fields are missing.
- Reviews: summary and recent visible reviews from the public API, with loading, empty, and error states. No review submission form on the public detail page.
- Related services: up to four same-category cards excluding the current service, using v7 card language.
- States: premium skeleton/loading, designed not-found and error panels with retry and back-to-services actions.

## Accessibility and Performance

- Semantic landmarks and heading order; one `h1`.
- Visible focus states, keyboard-safe links/buttons, sufficient blue/white and dark-mode contrast.
- Motion respects reduced motion and avoids layout-thrashing animations.
- Avoid loading reviews and related services until the service is ready; cancel fetches on unmount or slug change.
- No extra runtime dependencies.

## Verification

- Backend catalog tests for enriched service fields and missing-provider fallbacks.
- Frontend tests for: enriched render, guest login `returnTo`, signed-in Book destination, reviews load/empty/error states, related services filtering, loading/error/not-found, and provider fallback.
- Full backend and frontend suites plus production build.
- Local visual check at desktop and mobile in light and dark mode.
