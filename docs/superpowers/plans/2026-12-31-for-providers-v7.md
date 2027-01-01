# For Providers v7 Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved v7 public design to `/for-providers` with a complete provider recruitment and onboarding landing page, including a real `#approval` section and provider FAQ accordion, using only approved claims and real product capabilities.

**Architecture:** Add a focused `ProviderFaq` accordion component under `components/for-providers/`, compose the static hero, why-join, approval, workspace, and CTA sections in `ForProvidersPage.jsx`, and add one page-scoped `for-providers.scss`. Reuse `Reveal`, `ResilientImage`, `useScrollProgress`, `useReducedMotion`, `usePageMeta`, `useLocation`, and existing tokens/chrome.

**Tech Stack:** React 19, React Router 8, Vite 8, Vitest 5, Testing Library, user-event, plain SCSS, Playwright and axe-core for verification.

**Spec:** `docs/superpowers/specs/2026-12-31-for-providers-v7-design.md`

## Global Constraints

- Preserve the H1 text exactly: `Grow Your Trade Across Takoradi, Sekondi & Tarkwa`.
- Extend the existing v7 visual language. Light mode is blue and white; dark mode is blue on near-black via shared `--hg-` tokens.
- Use a page-scoped `fp-` class namespace and a `ProviderFaq` component with `fp-faq` classes. Do not modify `TrustAndProviderSections.jsx`, which remains for legacy routes.
- No backend or API changes. No fake earnings, commission percentages, provider counts, testimonials, new images, or new dependencies.
- Mobile-first, responsive from 320px up, no horizontal overflow, touch targets at least 44px.
- Motion is transform and opacity based, purposeful, and disabled under `prefers-reduced-motion`.
- `/for-providers#approval` must work for direct loads and React Router hash navigation: focus and scroll the `#approval` section below the sticky header, smooth by default and instant under reduced motion.
- Write the failing test first for every behavior change.

## Review Focus

- Provider FAQ trigger clicked twice or a second item opened: previous panel closes, `aria-expanded` matches visibility, and trigger/panel ids stay linked.
- `/for-providers#approval` loaded directly or reached from a footer Link: the approval section exists with `id="approval"`, receives focus, and lands below the sticky header without covering the step content.
- Reduced-motion users: hero photo parallax is static, all sections remain visible, FAQ animation and button travel stop, and scroll/resize listeners clean up on unmount.
- Dark mode and dark CTA panel: the legacy global dark link rule does not override button labels, and focus rings on the dark CTA use a high-contrast sky ring.
- 320px screens and image failure: long FAQ answers, step descriptions, and chips wrap without horizontal overflow; `ResilientImage` fallback renders cleanly with alt text and initials.

---

### Task 1: Provider FAQ accordion

**Files:**
- Create: `frontend/src/components/for-providers/ProviderFaq.jsx`
- Test: `frontend/src/components/for-providers/ProviderFaq.test.jsx`

**Interfaces:**
- Consumes: `useId`, `useState` from React; `ChevronDown` from `../common/LucideIcons.jsx`.
- Produces: default export `ProviderFaq({ items, defaultOpenIndex = 0 })` where `items` is `Array<{ id: string, question: string, answer: string }>`. Renders `.fp-faq`, `.fp-faq__item`, `.fp-faq__heading`, `.fp-faq__trigger`, `.fp-faq__icon`, `.fp-faq__panel`; buttons carry `aria-expanded`/`aria-controls`; panels carry `role="region"`, `aria-labelledby`, and `hidden` when closed.

- [ ] **Step 1: Write the failing test**

`ProviderFaq.test.jsx` mirrors the accessible accordion contract:
- Renders all questions, first answer open, others hidden; first trigger `aria-expanded="true"`.
- Clicking the second question opens it and closes the first.
- Clicking the open trigger again closes it.
- Every trigger has an id and `aria-controls` equal to its panel id, and every panel has `aria-labelledby` equal to its trigger id.

- [ ] **Step 2: Run test to verify it fails**

Run from `frontend`: `npx.cmd vitest run src/components/for-providers/ProviderFaq.test.jsx`
Expected: FAIL because `./ProviderFaq` does not exist.

- [ ] **Step 3: Implement `ProviderFaq`**

Use local `openIndex` state initialized to `defaultOpenIndex`. Clicking the open trigger sets `null`; clicking another sets that index. Use `useId()` plus index for trigger and panel ids. Render native `<button type="button">` inside `<h3>`, `ChevronDown` with `aria-hidden="true"`, and a hidden panel containing `<p>{item.answer}</p>`. Add `is-open` on the open wrapper.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx.cmd vitest run src/components/for-providers/ProviderFaq.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/for-providers/ProviderFaq.jsx frontend/src/components/for-providers/ProviderFaq.test.jsx
git commit -m "feat(for-providers): add accessible provider FAQ accordion"
```

---

### Task 2: For Providers page composition and tests

**Files:**
- Modify: `frontend/src/pages/public/ForProvidersPage.jsx`
- Create: `frontend/src/pages/public/ForProvidersPage.test.jsx`
- Keep unchanged but rerun: `frontend/src/pages/public/PublicPages.test.jsx`

**Interfaces:**
- Consumes: `Link`, `useLocation` from `react-router`; `useEffect`, `useRef` from React; `usePageMeta`; `useReducedMotion`, `useScrollProgress` from `../../hooks/useMotion`; `Reveal` from `../../components/landing/Reveal`; `ResilientImage` from `../../components/common/ResilientImage.jsx`; `assetUrl` from `../../utils/assetUrl.js`; `ProviderFaq` from `../../components/for-providers/ProviderFaq`; icons `ArrowRight`, `BadgeCheck`, `CalendarCheck`, `CalendarClock`, `ClipboardList`, `Lock`, `MessageSquareText`, `Search`, `ShieldCheck`, `Star`, `UserCheck` from `../../components/common/LucideIcons.jsx`.
- Produces: default export `ForProvidersPage` rendering `<main id="main" className="fp-page">` with hero, `#why`, `#approval`, `#workspace`, `#provider-faq`, and closing CTA.

Exact content:

- Hero (`aria-labelledby="fp-hero-title"`): eyebrow `For Skilled Artisans & Specialists`; H1 `Grow Your Trade Across Takoradi, Sekondi & Tarkwa`; lede `Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer.`; primary link `Create a provider account` to `/auth/register/provider`; ghost link `Sign in` to `/auth/login`; chips `Keep your own schedule`, `Escrow-secured payments`, `Build verified reviews`. Media: `.fp-hero__media` ref with `.fp-hero__photo` parallax wrapper containing `ResilientImage` `src={assetUrl('images/provider_opportunity_ghana_1794927093790.jpg')}`, alt `A Ghanaian service provider at work`, initials `HG`, `loading="lazy"` not used for hero (eager default), plus caption card with `BadgeCheck` icon and text `For local professionals across Sekondi-Takoradi`.
- Why join section `id="why"` (`aria-labelledby="fp-why-title"`): eyebrow `Why join HANDY GRID`; H2 `Built to help local professionals get found and get paid.`; lede `HANDY GRID brings customers who are ready to book, gives you a verified profile that shows your standards, and keeps payments protected from booking to sign-off.`; four benefit cards:
  1. `Get discovered by nearby customers` / `Your verified profile, services, prices, and reviews appear to customers searching across Sekondi-Takoradi.` (`Search`)
  2. `Manage your work in one place` / `Keep your calendar, services, and prices in one place, and message customers in-app.` (`CalendarCheck`)
  3. `Get paid through escrow` / `Payments are held securely and released after the customer approves completed work, with wallet and payout tracking.` (`Lock`)
  4. `Build lasting trust` / `Grow a review history from completed, verified jobs and show customers your verified credentials.` (`Star`)
- Approval section `id="approval"` with `tabIndex={-1}` (`aria-labelledby="fp-approval-title"`): eyebrow `Approval process`; H2 `How to become a verified provider`; lede `Every provider is reviewed before appearing on the marketplace, so customers can book with confidence.`; four numbered step cards:
  1. `Create your provider account` / `Register as a provider and tell us which trades you offer across Sekondi-Takoradi.` (`UserCheck`)
  2. `Complete your profile and verification` / `Add your display name, headline, experience, services, and submit your Ghana Card, trade credentials, and local references for vetting.` (`ClipboardList`)
  3. `Get approved and publish your services` / `Once our Takoradi vetting team approves your profile, publish your services, prices, and availability.` (`BadgeCheck`)
  4. `Receive bookings and get paid` / `Respond to instant bookings or customer requests, message customers in-app, and receive escrow-protected payouts after completed work.` (`CalendarCheck`)
- Workspace section `id="workspace"` (`aria-labelledby="fp-workspace-title"`): eyebrow `Your provider workspace`; H2 `Everything you need to run your trade in one place.`; lede `From the first enquiry to payout, your services, schedule, bookings, messages, and reviews stay together.`; four tool cards:
  1. `Services and prices` / `List the services you offer, describe what is included, and set clear prices or quote-based work.` (`ClipboardList`)
  2. `Availability` / `Set when you can work so customers can book eligible time slots or send a request.` (`CalendarClock`)
  3. `Bookings and messages` / `Manage booking requests, message customers in-app, and keep track of job status and arrival updates.` (`MessageSquareText`)
  4. `Wallet, payouts, and reviews` / `Track escrow payments, manage payouts to Mobile Money or bank, and build reviews from completed jobs.` (`ShieldCheck`)
- FAQ section `id="provider-faq"` (`aria-labelledby="fp-faq-title"`): eyebrow `Provider questions`; H2 `Frequently asked questions for providers`; `ProviderFaq` with `defaultOpenIndex={0}` and items:
  - `cost`: `What does it cost to join HANDY GRID?` / `There are zero subscription fees. You pay only on completed bookings.`
  - `verification`: `How are providers verified?` / `Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.`
  - `payouts`: `How and when do I get paid?` / `Customer payments are held in escrow and released after the customer approves completed work. Payouts go directly to your MTN MoMo or bank account, and you can track wallet activity in your dashboard.`
  - `pricing`: `Who decides my prices?` / `You set your own prices for the services you list, whether fixed prices or quote-based work.`
  - `areas`: `Which areas can I serve?` / `HANDY GRID serves Sekondi-Takoradi and nearby towns including Takoradi, Sekondi, Anaji, Effiakuma, Kwesimintsim, and Tarkwa. Set your locality and availability to match where you work.`
- Closing CTA (`aria-labelledby="fp-cta-title"`): H2 `Ready to grow your trade on HANDY GRID?`; copy `Create your provider account, complete verification, and start receiving bookings from customers across Sekondi-Takoradi.`; links `Create a provider account` to `/auth/register/provider` and `Contact support` to `/contact`.

Behavior in the page:
- Hash handling: `const { hash } = useLocation()`; `useEffect` on `[hash, reducedMotion]` decodes `hash.slice(1)`, finds the target, focuses it with `{ preventScroll: true }`, and calls `target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })`.
- Hero parallax: `heroRef` on `.fp-hero__media`; `parallax = useScrollProgress(heroRef, { disabled: reduced, fromTop: true })`; `.fp-hero__photo` gets a small translate/scale derived from clamped progress, and undefined style when `reduced`.

- [ ] **Step 1: Write the failing page test**

`ForProvidersPage.test.jsx` renders inside `<MemoryRouter>` and pins:
- One H1 with exact text `Grow Your Trade Across Sekondi-Takoradi`; hero eyebrow, lede, links `Create a provider account` (`/auth/register/provider`) and `Sign in` (`/auth/login`), chips, image alt `A Ghanaian service provider at work`, caption, and `.fp-hero__photo` transform unset under mocked reduced motion; scroll listeners cleaned up on unmount.
- Why join heading, lede snippet, and all four benefit headings/descriptions.
- Approval section exists with id `approval`, heading, and all four step headings/descriptions.
- Workspace heading and all four tool headings/descriptions.
- FAQ heading, five questions, first expanded, clicking second opens its answer and closes first, clicking second again closes it.
- Closing CTA scoped via heading `.closest('section')` (assert not null) has heading, copy, and links to `/auth/register/provider` and `/contact`.
- Old shared sections absent: `Why Choose HANDY GRID?` and `Turn Your Skills Into Opportunities.` not in document.
- ResilientImage fallback: firing error on the hero image renders an `img`-role fallback with alt text and initials `HG`.
- Hash focus: render with `initialEntries={['/for-providers#approval']}`, stub `Element.prototype.scrollIntoView` and `window.matchMedia`; assert `#approval` has focus and `scrollIntoView` was called with smooth (and `auto` for reduced motion). Restore globals after each test.

- [ ] **Step 2: Run tests to verify they fail**

Run from `frontend`: `npx.cmd vitest run src/pages/public/ForProvidersPage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: new page test fails because old page lacks v7 content and `#approval`; existing PublicPages heading assertion still passes.

- [ ] **Step 3: Implement `ForProvidersPage`**

Replace legacy imports with the v7 composition above. Wrap major blocks in `Reveal` (inner card elements separate from Reveal wrappers for hover transitions where needed). Use classes: `fp-page`, `fp-hero`, `fp-hero__inner`, `fp-hero__copy`, `fp-hero__title`, `fp-hero__lede`, `fp-hero__actions`, `fp-hero__chips`, `fp-hero__media`, `fp-hero__photo`, `fp-hero__img`, `fp-hero__caption`, `fp-section`, `fp-section__head`, `fp-section-title`, `fp-section-lede`, `fp-why`, `fp-why__grid`, `fp-why__copy`, `fp-benefits`, `fp-benefit`, `fp-benefit__icon`, `fp-approval`, `fp-steps`, `fp-step`, `fp-step__number`, `fp-step__icon`, `fp-step__eyebrow`, `fp-workspace`, `fp-tools`, `fp-tool`, `fp-tool__icon`, `fp-faq-section`, `fp-faq__layout`, `fp-faq__intro`, and CTA classes `fp-cta-section`, `fp-cta`, `fp-cta__title`, `fp-cta__text`, `fp-cta__actions`, `fp-cta__ghost`.

- [ ] **Step 4: Run focused tests to verify they pass**

Run: `npx.cmd vitest run src/components/for-providers/ProviderFaq.test.jsx src/pages/public/ForProvidersPage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/public/ForProvidersPage.jsx frontend/src/pages/public/ForProvidersPage.test.jsx
git commit -m "feat(for-providers): redesign provider landing page and approval path"
```

---

### Task 3: For Providers v7 styles, responsive motion, and full verification

**Files:**
- Create: `frontend/src/styles/for-providers.scss`
- Modify: `frontend/src/styles/index.scss`
- Visual verification only; no snapshot files committed.

**Interfaces:**
- Consumes: shared tokens and utilities from `tokens.scss`, `landing.scss`, existing motion hooks; class names from Tasks 1 and 2.
- Produces: complete light and dark styling for the `fp-` namespace with responsive layout and reduced-motion behavior.

- [ ] **Step 1: Add the page stylesheet and import**

Create `for-providers.scss` after `contact.scss` in `styles/index.scss` and update the comment block. Implement:
- `.hg-route-enter:has(> .fp-page) { max-width: none; padding: 0 !important; }`; `.fp-page` with `--fp-section-y: clamp(3.5rem, 8vw, 6.5rem)`, `overflow-x: clip`, color `var(--hg-fg)`.
- `.fp-page #approval { scroll-margin-top: 5.5rem; }`.
- `.fp-hero`: full-bleed ambient sky/navy gradient and bottom border; `.ln-wrap` grid copy plus media; title clamp `2.4rem` to `4.25rem`; lede; actions; chips; media panel with rounded frame, border, shadow, `.fp-hero__photo` absolute inset, real image `object-fit: cover`, caption glass card with icon; hide media below 900px? Keep media below copy at `aspect-ratio: 16/10` on mobile like About.
- `.fp-section`, `.fp-section__head`, `.fp-section-title`, `.fp-section-lede` matching v7 typography.
- Why join: background `var(--hg-bg)`; two-column grid with copy left and `.fp-benefits` 2x2 grid right; benefit cards raised with icon tiles, headings, descriptions, hover lift; stack below 960px.
- Approval: background `var(--hg-bg-muted)`; four-step grid with step cards, number badge, icon tile, eyebrow `Step 01`, heading, copy; responsive 4 -> 2 -> 1 columns; hover lift optional.
- Workspace: background `var(--hg-bg)`; four tool cards in auto-fit grid with icon tiles, headings, descriptions, hover lift.
- FAQ: background `var(--hg-bg-muted)`; two-column layout with sticky intro on desktop and `.fp-faq__intro`; styles for `.fp-faq`, `.fp-faq__item`, `.fp-faq__heading`, `.fp-faq__trigger` (min-height 56px, focus-visible), `.fp-faq__icon` rotation, `.fp-faq__panel` open fade/rise animation under no-preference; stack below 980px and disable sticky on short viewports.
- Closing CTA: background `var(--hg-bg)`; dark navy gradient panel, local `--hg-ring: #6db6ff`, centered title/copy/actions, light primary button, ghost white/sky button with `--ln-btn-fg: #eaf1ff` and `border-color: var(--ln-sky-soft, #6db6ff)`.
- Dark refinements for hero, benefits, approval steps, tools, FAQ items, CTA; specificity-safe `[data-bs-theme='dark'] .fp-page a.ln-btn:not(.btn) { color: var(--ln-btn-fg); }`.
- Reduced motion block disabling parallax, hover travel, button transforms, animations, and FAQ panel animation; responsive breakpoints at 980px, 960px, 900px, 600px; `overflow-wrap: anywhere` on headings, steps, FAQ, and chips.

- [ ] **Step 2: Run focused tests, full frontend tests, build, and targeted lint**

Run from `frontend`:
- `npx.cmd vitest run src/components/for-providers src/pages/public/ForProvidersPage.test.jsx src/pages/public/PublicPages.test.jsx` -> PASS.
- `npm.cmd test` -> all files pass.
- `npm.cmd run build` -> succeeds.
- `npx.cmd eslint src/components/for-providers src/pages/public/ForProvidersPage.jsx src/pages/public/ForProvidersPage.test.jsx` -> clean.

- [ ] **Step 3: Visual, reduced-motion, and axe verification**

Use local Vite on port 5174 with `/for-providers`:
- Capture and inspect desktop 1440px, mobile 390px, and mobile 320px in light and dark mode.
- Confirm zero axe WCAG 2.2 AA and best-practice violations, document width equals viewport, readable contrast, focus rings visible, and no page errors from this page.
- Confirm hero image loads with naturalWidth > 0, fallback test covers failure, `#approval` lands at 88px below a 69px header on direct hash load, FAQ toggles, and reduced motion renders static hero photo with all content visible.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles/for-providers.scss frontend/src/styles/index.scss
git commit -m "feat(for-providers): style provider landing page in v7"
```
