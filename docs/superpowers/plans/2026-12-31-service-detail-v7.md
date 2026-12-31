# Service Detail v7 Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved v7 public redesign to `/services/:slug` with real provider/review/related data, premium mobile-first blue/white and blue/black styling, and purposeful motion.

**Architecture:** Enrich the existing catalog service response with real `ProviderProfile` fields, then compose the service detail page from focused React components (`BookingPanel`, `ProviderCard`, `ReviewsPanel`, `RelatedServices`) using existing `Reveal`, `useMotion`, reviews, and catalog services. Add one page-scoped SCSS file and keep the public header/footer and existing routing behavior.

**Tech Stack:** Spring Boot 3.4 / Java 21 / JUnit 5 / MockMvc; React 19 / React Router 8 / Vite 8 / Vitest 5 / MSW 3 / plain SCSS.

**Spec:** `docs/superpowers/specs/2026-12-31-service-detail-v7-design.md`

## Global Constraints

- Extend the existing v7 tokens, typography, glass public header/footer, and motion language. Do not introduce a separate visual system.
- Light mode is blue and white; dark mode is blue on near-black. Reuse CSS variables from `tokens.scss`.
- Mobile-first and responsive at all widths; no horizontal overflow; touch targets at least 44px.
- Motion is transform/opacity only, purposeful, and disabled under `prefers-reduced-motion`.
- Use real API data only. No fake reviews, ratings, galleries, or provider details.
- Guest `Book` link: `/auth/login?returnTo=/services/:slug`. Signed-in `Book` link stays `/dashboard/customers`. Restoring state keeps Book disabled.
- No inline booking UI on this page. No new runtime dependencies.
- Run the failing test first for every behavior change, then implement until green, then commit the slice.

## Review Focus

- Provider profile missing or incomplete: service still renders with provider name/location fallback and no invented rating or reviews.
- Zero reviews: reviews panel shows honest empty state without fetching/repeating data incorrectly.
- Related services includes the current slug or request fails: current service is excluded and section hides or shows no fabricated cards.
- Auth is still restoring or review/search requests are slow/fail: main service detail remains usable and Book shows the correct signed-in/guest/disabled state.
- Long provider/service text on narrow mobile and dark mode: no overlap, truncation traps, or low-contrast text.

---

### Task 1: Backend catalog provider enrichment

**Files:**
- Modify: `backend/src/main/java/com/handygrid/apiv1/ApiV1CatalogController.java`
- Test: `backend/src/test/java/com/handygrid/apiv1/ApiV1CatalogControllerIT.java` (create)

**Interfaces:**
- Consumes: `ProviderProfile` getters `getUserId()`, `getProviderType()`, `getDisplayName()`, `getHeadline()`, `getBiography()`, `getBusinessName()`, `getYearsExperience()`, `getAverageRating()`, `getTotalReviews()`, `getCompletedJobs()`.
- Produces service detail/search item keys:
  - `providerUserId`: Integer or null
  - `providerType`: String (`INDIVIDUAL` default when profile missing)
  - `providerHeadline`: String or null
  - `providerBiography`: String or null
  - `providerBusinessName`: String or null
  - `providerYearsExperience`: Integer or null
  - `providerCompletedJobs`: Integer or null
  - `rating`: BigDecimal/number when `totalReviews > 0`, otherwise null
  - `reviewCount`: int (`totalReviews`, default 0)

- [ ] **Step 1: Write the failing integration test**

Create `ApiV1CatalogControllerIT` with `@SpringBootTest`, `@AutoConfigureMockMvc`, `@ActiveProfiles("test")`. Save a provider user, a `ProviderProfile` (`displayName = "Ama Repairs"`, `providerType = "BUSINESS"`, `headline = "Same-day plumbing"`, `biography = "Trusted local team"`, `businessName = "Ama Repairs Ltd"`, `yearsExperience = 8`, `averageRating = 4.75`, `totalReviews = 12`, `completedJobs = 40`), insert one category row (`slug = "home-services"`, `name = "Home services"`) with `JdbcTemplate`, and save a PUBLISHED `ServiceListing` linked to that provider/category. MockMvc `GET /api/v1/services/{slug}` should return 200 with:
```java
jsonPath("$.providerUserId").value(providerUser.getId())
jsonPath("$.providerType").value("BUSINESS")
jsonPath("$.providerHeadline").value("Same-day plumbing")
jsonPath("$.providerBiography").value("Trusted local team")
jsonPath("$.providerBusinessName").value("Ama Repairs Ltd")
jsonPath("$.providerYearsExperience").value(8)
jsonPath("$.providerCompletedJobs").value(40)
jsonPath("$.rating").value(4.75)
jsonPath("$.reviewCount").value(12)
```
Also test a provider profile with `totalReviews = 0` returns `rating` null and `reviewCount` 0. Clean up `serviceRepository`, `providerRepository`, `userSessionRepository`, `userRepository`, and delete the category row in `@BeforeEach`/`@AfterEach`.

- [ ] **Step 2: Run test to verify it fails**

Run from `backend`: `.\gradlew.bat test --tests "com.handygrid.apiv1.ApiV1CatalogControllerIT"`
Expected: FAIL on missing `providerUserId` or `providerHeadline` JSON paths (`No value at JSON path`).

- [ ] **Step 3: Implement enrichment in `ApiV1CatalogController.toItem`**

After resolving `ProviderProfile profile`, add the fields above to `out`. Use:
- `providerType`: `profile != null && StringUtils.hasText(profile.getProviderType()) ? profile.getProviderType() : "INDIVIDUAL"`
- `rating`: `profile != null && profile.getTotalReviews() != null && profile.getTotalReviews() > 0 ? profile.getAverageRating() : null`
- `reviewCount`: `profile != null && profile.getTotalReviews() != null ? profile.getTotalReviews() : 0`
- nullable profile fields from `profile` when present, otherwise null.

- [ ] **Step 4: Run test to verify it passes**

Run: `.\gradlew.bat test --tests "com.handygrid.apiv1.ApiV1CatalogControllerIT"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/main/java/com/handygrid/apiv1/ApiV1CatalogController.java backend/src/test/java/com/handygrid/apiv1/ApiV1CatalogControllerIT.java
git commit -m "feat(catalog): expose real provider details on service responses"
```

---

### Task 2: Reviews and related services components

**Files:**
- Create: `frontend/src/components/service-detail/ReviewsPanel.jsx`
- Create: `frontend/src/components/service-detail/RelatedServices.jsx`
- Test: `frontend/src/components/service-detail/ReviewsPanel.test.jsx`
- Test: `frontend/src/components/service-detail/RelatedServices.test.jsx`

**Interfaces:**
- Consumes: `fetchRatingSummary(providerUserId, { signal })` and `fetchProviderReviews(providerUserId, { signal, pageSize })` from `services/reviewsService`; `searchServices(filters, { signal })` from `services/catalogService`.
- Produces:
  - `<ReviewsPanel providerUserId={number | null} />`: renders summary, review list, or honest empty/error/loading states; returns `null` when no `providerUserId`.
  - `<RelatedServices categorySlug={string} currentSlug={string} />`: renders up to four related service links, excluding `currentSlug`; returns `null` when no category or no related results.

- [ ] **Step 1: Write failing component tests**

`ReviewsPanel.test.jsx` with MSW `setupServer` and `onUnhandledRequest: 'error'`:
- Renders `Provider reviews`, summary text `4.5 average` and `2 reviews`, review author/text/Rating.
- Empty summary `{ averageRating: null, totalReviews: 0 }` and `items: []` renders `No reviews yet` and `No verified reviews yet.`.
- Rejected reviews request renders an alert with the error detail while retaining the heading.
- `providerUserId={null}` renders nothing and makes no request.

`RelatedServices.test.jsx`:
- Search response with three items including current slug renders two links and excludes current slug.
- Rejected search request hides the section (renders nothing) without throwing.
- `categorySlug=""` renders nothing and makes no request.

- [ ] **Step 2: Run tests to verify they fail**

Run from `frontend`: `npx.cmd vitest run src/components/service-detail/ReviewsPanel.test.jsx src/components/service-detail/RelatedServices.test.jsx`
Expected: FAIL because components do not exist.

- [ ] **Step 3: Implement components**

Use `AbortController` cleanup, `useEffect`, local status/error state, `Link` from `react-router`, and semantic headings. `RelatedServices` calls `searchServices({ category: categorySlug }, { pageSize: 6, signal })`, filters `item.slug !== currentSlug`, slices to 4, and uses existing listing link `/services/${slug}`. Use small `sv-` class names only.

- [ ] **Step 4: Run tests to verify they pass**

Expected: both test files PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/service-detail frontend/src/components/service-detail/*.test.jsx
git commit -m "feat(service-detail): add provider reviews and related services components"
```

---

### Task 3: Service detail hero, booking rail, provider card, styles and page integration

**Files:**
- Create: `frontend/src/components/service-detail/BookingPanel.jsx`
- Create: `frontend/src/components/service-detail/ProviderCard.jsx`
- Create: `frontend/src/styles/service-detail.scss`
- Modify: `frontend/src/pages/public/PublicServicePage.jsx`
- Modify: `frontend/src/styles/index.scss`
- Modify: `frontend/src/pages/public/PublicPages.test.jsx`
- Add: `frontend/src/pages/public/PublicServicePage.test.jsx`

**Interfaces:**
- Consumes: `Reveal` from `components/landing/Reveal`, `CheckIcon`, `Icon`, `formatPrice`, `ReviewsPanel`, `RelatedServices`, `useAuth`.
- Produces:
  - `<BookingPanel listing={object} status={'restoring'|'authenticated'|'unauthenticated'} isSignedIn={boolean} slug={string} />`
  - `<ProviderCard listing={object} />`
  - Fully redesigned `PublicServicePage`.

- [ ] **Step 1: Write failing page and component tests**

Create `PublicServicePage.test.jsx` with MSW overriding `/api/v1/services/:slug`, `/api/v1/categories`, `/api/v1/providers/:id/rating-summary`, `/api/v1/providers/:id/reviews`, and `/api/v1/search/services`. Mock `AuthContext` with mutable state. Test:
- Enriched ready state: h1 title, category, description, included list, provider name/headline/business/years/completed jobs/rating, price, booking type, reviews section, related links excluding current, breadcrumb back to `/services`.
- Guest Book link: href `/auth/login?returnTo=/services/event-photography-coverage`.
- Signed-in Book link: href `/dashboard/customers`.
- Restoring state: Book is disabled.
- Loading state has `role="status"` / `aria-busy="true"`.
- 404 renders `Service not found` with Browse services link; server error renders retry button, and clicking retry triggers a new service request.
- Provider missing fields: renders fallback provider name/location and no crash; no rating badge.
- Long title and long provider headline still render in full and the primary Book action remains present.

Update existing `PublicPages.test.jsx` service test to expect guest Book href `/auth/login?returnTo=/services/event-photography-coverage`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx.cmd vitest run src/pages/public/PublicServicePage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: FAIL on missing enriched fields, wrong Book href, and missing new states.

- [ ] **Step 3: Implement page components and styles**

`PublicServicePage.jsx`:
- Keep existing fetch logic for categories/service and retry.
- Wrap layout in `.sv-page` inside existing `AppLayout` chrome (route already lives under `AppLayout`).
- Breadcrumb link `Back to services` to `/services`.
- Hero section with category pill, `h1`, provider/location, summary, ambient/blue decorative background using CSS only.
- Desktop two-column `.sv-layout`: main `.sv-content` and `<aside>` containing `BookingPanel`.
- Main sections: description, included list, `ProviderCard`, `<ReviewsPanel providerUserId={listing.providerUserId} />`, `<RelatedServices categorySlug={listing.categorySlug} currentSlug={listing.slug} />`.
- `BookingPanel`: price via `formatPrice`, booking type label (`Instant booking` for `INSTANT`, `Request booking` otherwise), trust bullets (`Verified local providers`, `Secure in-app payments`, `Support when you need it`), accessible primary Book action:
  - restoring: disabled button `Book`
  - signed-in: `<a href="/dashboard/customers">Book</a>`
  - guest: `<Link to={`/auth/login?returnTo=/services/${slug}`}>Book</Link>`
- Mobile sticky bottom action bar or top-prominent CTA that does not obscure footer; ensure no duplicate visible Book links with conflicting accessible names in tests (use one primary Book action per state; sticky behavior via CSS only if desired).
- `ProviderCard`: provider name, type label, location, headline, business name, years of experience, completed jobs, rating and review count when present; hide missing fields gracefully.
- Loading: skeleton card or status panel with animated shimmer respecting reduced motion. Error/not-found: designed state panel with retry/browse links.

`service-detail.scss`:
- `.sv-*` classes for page wrapper, breadcrumb, hero ambient background, category pill, title typography, meta, desktop grid with sticky booking rail, content cards, provider card, reviews, related cards, mobile responsive breakpoints, dark mode via tokens, `prefers-reduced-motion` overrides.
- Reuse `Reveal` for hero/content sections and subtle CSS hover/press transitions only.
- Import after `auth` in `styles/index.scss` (`@import 'service-detail';`) and update comments.

- [ ] **Step 4: Run focused tests to verify they pass**

Run: `npx.cmd vitest run src/components/service-detail/ReviewsPanel.test.jsx src/components/service-detail/RelatedServices.test.jsx src/pages/public/PublicServicePage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: PASS.

- [ ] **Step 5: Run full verification**

From `backend`: `.\gradlew.bat test`
From `frontend`: `npm.cmd test`, then `npm.cmd run build`
Expected: all backend tests pass, all frontend tests pass, production build succeeds. Then check `/services/event-photography-coverage` locally at desktop and mobile widths in light and dark mode for readable contrast, no horizontal overflow, full long text wrapping, and calm reduced-motion behavior.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/service-detail frontend/src/pages/public/PublicServicePage.jsx frontend/src/pages/public/PublicServicePage.test.jsx frontend/src/pages/public/PublicPages.test.jsx frontend/src/styles/service-detail.scss frontend/src/styles/index.scss
git commit -m "feat(service-detail): redesign service detail with v7 layout and real data"
```
