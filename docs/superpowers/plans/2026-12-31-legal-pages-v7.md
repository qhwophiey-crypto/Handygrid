# Legal Pages v7 Redesign Implementation Plan (Terms and Privacy)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved v7 public design to `/terms` and `/privacy` with one shared, calm legal reading layout, navigation aids, progress, dark mode, and print support, without changing legal wording.

**Architecture:** Add a reusable `LegalLayout` component that renders the legal hero, sticky reading progress bar, desktop sticky / mobile horizontal table of contents with active-section highlighting, cross-document card, and closing actions around existing `<article className="prose">` content. Refactor both legal pages to pass metadata and section arrays while leaving every legal section's JSX text untouched. Add one shared `legal.scss`.

**Tech Stack:** React 19, React Router 8, Vite 8, Vitest 5, Testing Library, plain SCSS, Playwright and axe-core for verification.

**Spec:** `docs/superpowers/specs/2026-12-31-legal-pages-v7-design.md`

## Global Constraints

- Preserve H1 text `Terms of Service` and `Privacy Policy`, all section ids, section order, and every legal wording phrase unchanged.
- Only replace the old broken subtitle separators with the plain subtitles defined in the spec; add metadata via `usePageMeta`.
- Extend the existing v7 visual language with an `lp-` class namespace. Light mode is blue and white; dark mode is blue on near-black via shared `--hg-` tokens.
- No backend or API changes, no new dependencies or images.
- Mobile-first, responsive from 320px up, no horizontal overflow, touch targets at least 44px.
- Motion stays calm: no scroll-hidden legal content; only progress/hover/focus transitions, disabled under `prefers-reduced-motion`.
- Write the failing test first for every behavior change.

## Review Focus

- TOC link and anchor navigation: every TOC href resolves to an existing section, anchor jumps land headings below the sticky header and mobile TOC strip, and `aria-current="location"` follows the visible section without duplicates.
- 320px legal prose: long headings, paragraphs, lists, and inline code/emails wrap without horizontal overflow or clipped focus targets.
- Dark mode TOC and actions: the legacy global dark link rule must not override inactive/active TOC colors or `.ln-btn` labels in the cross-document card and footer.
- Reduced motion and missing IntersectionObserver: legal content is immediately visible, progress bar updates without animation, TOC defaults to the first section, and observer/listeners disconnect or remove on unmount.
- Print media: header, footer chrome, progress bar, TOC, cross-document card, and footer actions are hidden; legal content prints cleanly in one column with readable dark text.

---

### Task 1: Shared `LegalLayout` component and tests

**Files:**
- Create: `frontend/src/components/legal/LegalLayout.jsx`
- Test: `frontend/src/components/legal/LegalLayout.test.jsx`

**Interfaces:**
- Consumes: `useEffect`, `useRef`, `useState` from React; `Link` from `react-router`; `useScrollProgress` from `../../hooks/useMotion`.
- Produces: default export `LegalLayout({ eyebrow, title, subtitle, sections, otherDocument, children })` where `sections` is `Array<{ id, title }>` and `otherDocument` is `{ title, description, to, cta }` or null. Renders `<main id="main" className="lp-page">` with `.lp-progress`, `.lp-hero`, `.lp-layout`, `.lp-toc`, `.lp-content`, `.lp-cross`, and `.lp-footer`.

Markup contract:
- Page root ref for `useScrollProgress(pageRef, { fromTop: true })`, custom property `--lp-p` on `<main>`, and `<div className="lp-progress" aria-hidden="true"><b /></div>`.
- Hero: eyebrow via `.ln-eyebrow`, H1 `id="lp-title"`, subtitle, and `.lp-hero__meta` showing `${sections.length} sections`.
- Layout: `.ln-wrap lp-layout`, `<nav className="lp-toc" aria-label="On this page">` with label `On this page` and list of `<a href={`#${section.id}`}>` links; active link gets `aria-current="location"`. Content wrapper renders `{children}` then `.lp-cross` aside with eyebrow `Related document`, title, description, and `<Link to={otherDocument.to} className="ln-btn ln-btn--ghost">{otherDocument.cta}</Link>`.
- Footer: `.ln-wrap lp-footer__inner` with `<Link to="/auth/login" className="ln-btn">Back to sign in</Link>` and `<Link to="/contact" className="ln-btn ln-btn--ghost">Contact support</Link>`.
- Active section: local state initialized to `sections[0]?.id || ''`; `useEffect` creates an `IntersectionObserver` on all section elements with `rootMargin: '-15% 0px -65% 0px'`, picks the first intersecting entry ordered by `boundingClientRect.top`, updates active id, and disconnects on cleanup. When `IntersectionObserver` is undefined, it returns without throwing.

- [ ] **Step 1: Write the failing test**

`LegalLayout.test.jsx` with two representative sections (`first`, `second`) pins:
- Renders eyebrow `Legal`, H1 `Terms of Service`, subtitle, and `2 sections`.
- TOC nav `On this page` has two links with names `1. First` and `2. Second`, hrefs `#first` and `#second`; first link has `aria-current="location"`, second does not.
- Children render (e.g. headings inside both section ids).
- Cross card renders `Related document`, heading `Privacy Policy`, description, and link `Read the Privacy Policy` to `/privacy`.
- Footer links `Back to sign in` (`/auth/login`) and `Contact support` (`/contact`).
- Progress bar `.lp-progress` exists with `aria-hidden="true"`.
- With a mock `IntersectionObserver` installed via `vi.stubGlobal`, triggering an intersecting entry for `second` updates `aria-current="location"` to the second link and removes it from the first; unmounting calls `disconnect`.
- Restore globals and mocks after each test.

- [ ] **Step 2: Run test to verify it fails**

Run from `frontend`: `npx.cmd vitest run src/components/legal/LegalLayout.test.jsx`
Expected: FAIL because `./LegalLayout` does not exist.

- [ ] **Step 3: Implement `LegalLayout`**

Use `useRef` for the page root and `useScrollProgress(pageRef, { fromTop: true })`. Compute `style={{ '--lp-p': progress }}` on `<main>`. Implement the TOC observer effect and exact markup/classes above. Use `decodeURIComponent` only if needed for hash; otherwise anchor ids are already valid.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx.cmd vitest run src/components/legal/LegalLayout.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/legal/LegalLayout.jsx frontend/src/components/legal/LegalLayout.test.jsx
git commit -m "feat(legal): add shared v7 legal document layout"
```

---

### Task 2: Refactor Terms and Privacy pages and add document tests

**Files:**
- Modify: `frontend/src/pages/legal/TermsOfService.jsx`
- Modify: `frontend/src/pages/legal/PrivacyPolicy.jsx`
- Create: `frontend/src/pages/legal/LegalPages.test.jsx`
- Keep unchanged but rerun: `frontend/src/pages/public/PublicPages.test.jsx`

**Interfaces:**
- Consumes: `usePageMeta`; `LegalLayout` with props from Task 1.
- Produces: `TermsOfService` and `PrivacyPolicy` pages wrapped in `LegalLayout` with all 17 and 9 existing `<section>` blocks preserved verbatim.

Exact metadata and TOC arrays:

- Terms `usePageMeta({ title: 'Terms of Service', description: 'Read the Terms of Service for using Handy Grid, including accounts, bookings, payments, provider conduct, and disputes.' })`.
- Terms `LegalLayout`: `eyebrow="Legal"`, `title="Terms of Service"`, `subtitle="Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana."`, `sections={TERMS_SECTIONS}`, `otherDocument={{ title: 'Privacy Policy', description: 'See how we collect, use, share, and protect personal data.', to: '/privacy', cta: 'Read the Privacy Policy' }}`.
- `TERMS_SECTIONS` in order: `using-handy-grid` / `1. Using Handy Grid`; `your-account` / `2. Your Account`; `marketplace-role` / `3. Our Role as a Marketplace`; `provider-verification` / `4. Provider Verification`; `services-pricing` / `5. Services and Pricing`; `bookings` / `6. Bookings, Job Progress, and Cancellations`; `payments` / `7. Payments, Commissions, and Payouts`; `subscriptions` / `8. Optional Subscriptions`; `promotions` / `9. Promotions`; `reviews` / `10. Reviews`; `acceptable-use` / `11. Messaging and Acceptable Use`; `reports` / `12. Reports, Suspension, and Closing Your Account`; `intellectual-property` / `13. Content and Intellectual Property`; `privacy` / `14. Privacy`; `disclaimers` / `15. Disclaimers, Liability Limits, and Indemnity`; `general` / `16. General Provisions`; `governing-law` / `17. Governing Law, Disputes, Updates, and Contact`.
- Privacy `usePageMeta({ title: 'Privacy Policy', description: "Learn how Handy Grid collects, uses, shares, and protects personal data under Ghana's Data Protection Act, 2012 (Act 843)." })`.
- Privacy `LegalLayout`: `eyebrow="Legal"`, `title="Privacy Policy"`, `subtitle="Handy Grid, Anaji, Takoradi, Western Region, Ghana. Data Protection Act, 2012 (Act 843)."`, `sections={PRIVACY_SECTIONS}`, `otherDocument={{ title: 'Terms of Service', description: 'Read the rules for using Handy Grid, bookings, payments, and provider conduct.', to: '/terms', cta: 'Read the Terms of Service' }}`.
- `PRIVACY_SECTIONS` in order: `who-we-are` / `1. Who We Are`; `what-data` / `2. What Data We Collect`; `how-why` / `3. How and Why We Use Your Data`; `who-share` / `4. Who We Share Data With`; `protection` / `5. How We Protect Your Data`; `rights` / `6. Your Rights`; `cookies` / `7. Cookies and Browser Storage`; `children` / `8. Children`; `changes` / `9. Changes and Contact`.

Content preservation rule:
- Keep the entire existing `<article className="prose" ...>...</article>` JSX body unchanged, including all text, `<strong>`, `<code>`, `<ul>`, and section ids. Only replace the outer old wrapper (`div.mx-auto`, `BrandMark`, old H1/subtitle, old footer) with `LegalLayout`. Remove now-unused `Link`/`BrandMark` imports.

- [ ] **Step 1: Write the failing tests**

`LegalPages.test.jsx` renders each document inside `<MemoryRouter>` and pins:
- Terms: H1 `Terms of Service`; subtitle text; `17 sections`; `.prose section` count 17; TOC has 17 links and every link href id resolves to an element whose H2 text matches the link text; spot-check preserved content `By creating an account or using Handy Grid`, `governed by the laws of the Republic of Ghana`, `support@handygrid.com`, and heading `17. Governing Law, Disputes, Updates, and Contact`; cross-link `Read the Privacy Policy` to `/privacy`; footer links `/auth/login` and `/contact`; document title contains `Terms of Service`.
- Privacy: H1 `Privacy Policy`; subtitle text; `9 sections`; `.prose section` count 9; TOC 9 links with matching section ids/headings; spot-check `This Privacy Policy explains how Handy Grid`, `privacy@handygrid.com`, `Data Protection Commission of Ghana`, and heading `9. Changes and Contact`; cross-link `Read the Terms of Service` to `/terms`; footer links; document title contains `Privacy Policy`.

- [ ] **Step 2: Run tests to verify they fail**

Run from `frontend`: `npx.cmd vitest run src/pages/legal/LegalPages.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: new legal page tests fail because old pages lack the layout, TOC, and metadata; existing PublicPages legal heading tests pass.

- [ ] **Step 3: Refactor both legal pages**

Use `usePageMeta` and `LegalLayout` with the exact constants/props above. Wrap the existing article verbatim. Do not alter any section wording, section ids, or order.

- [ ] **Step 4: Run focused tests to verify they pass**

Run: `npx.cmd vitest run src/components/legal/LegalLayout.test.jsx src/pages/legal/LegalPages.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/legal/TermsOfService.jsx frontend/src/pages/legal/PrivacyPolicy.jsx frontend/src/pages/legal/LegalPages.test.jsx
git commit -m "feat(legal): wrap Terms and Privacy in shared v7 layout"
```

---

### Task 3: Legal v7 styles, responsive motion, print, and full verification

**Files:**
- Create: `frontend/src/styles/legal.scss`
- Modify: `frontend/src/styles/index.scss`
- Visual verification only; no snapshot files committed.

**Interfaces:**
- Consumes: shared tokens and utilities from `tokens.scss`, `landing.scss`; class names from Tasks 1 and 2.
- Produces: complete light, dark, responsive, print, and reduced-motion styling for the `lp-` namespace.

- [ ] **Step 1: Add the shared stylesheet and import**

Create `legal.scss` after `for-providers.scss` in `styles/index.scss` and update the comment block. Implement:
- `.hg-route-enter:has(> .lp-page) { max-width: none; padding: 0 !important; }`; `.lp-page` with `overflow-x: clip`, color `var(--hg-fg)`, and background `var(--hg-bg)`.
- `.lp-progress`: `position: sticky; top: 4.25rem; z-index: 30; height: 3px;`; inner `b` is a full-width gradient bar with `transform-origin: left`, `transform: scaleX(var(--lp-p, 0))`, subtle transition under no-preference; reduced motion disables transition.
- `.lp-hero`: compact ambient blue/white gradient header (dark variant), padding block, `.ln-wrap` inner max-width around 56rem (or full `.ln-wrap` with max-width 64rem), H1 Fraunces clamp `2.2rem` to `3.5rem`, subtitle muted max-width ~46rem, `.lp-hero__meta` pill with section count.
- `.lp-layout`: grid `minmax(14rem, 17rem) minmax(0, 1fr)` gap `clamp(1.5rem, 4vw, 3rem)`, align start, padding-block `clamp(2rem, 5vw, 3.5rem) var(--lp-section-y)`.
- `.lp-toc`: sticky `top: 6rem`; raised rounded card with border, background, padding; `.lp-toc__label` uppercase small; `.lp-toc__list` vertical list; `.lp-toc__link` block/inline-flex with min-height 40-44px, padding, radius, muted color, hover/focus states; `aria-current="location"` uses primary tint background, primary text, nav indicator via border/inset accent; enough specificity to beat legacy dark anchor rule in both themes.
- `.lp-content`: min-width 0, max-width ~48rem.
- Prose typography scoped under `.lp-page .prose`: section spacing and `scroll-margin-top` (desktop ~6rem, mobile ~9rem with sticky strip); H2 Fraunces clamp ~1.55rem to 1.95rem, margin, color, wrap; paragraphs 1rem/1.75 color `--hg-fg-muted`; strong color `--hg-fg`; links accent color with underline; lists spacing, padding, markers sky/navy; `code` inline pill with bg-muted, border, radius, wrapping; horizontal rule borders; first/last spacing cleanup.
- `.lp-cross`: raised or tinted card with eyebrow `Related document`, title Fraunces, copy, and `.ln-btn` link margin-top; dark refinement.
- `.lp-footer`: border-top, padding-block, `.lp-footer__inner` flex wrap gap; `.ln-btn` actions; mobile full width where appropriate.
- Dark mode refinements for hero, TOC card/links, prose code, cross card, footer; `.lp-page a.ln-btn:not(.btn)` keeps local label colors.
- Reduced motion block disabling transitions/animations/hover transforms and scroll-behavior.
- Responsive <= 980px: `.lp-layout` single column; `.lp-toc` becomes sticky horizontal quick-jump strip under header (`top: 4.25rem`, z-index 20, glass background, horizontal scroll list with hidden scrollbar, chips no-wrap, 44px targets, padding/border), `.lp-toc__label` visually hidden or compact; section scroll margin increased to clear header + strip. <= 600px: hero/title sizing, footer actions full width, code wrapping, padding adjustments.
- `@media print`: hide `.ln-header`, `.ln-footer`, `.lp-progress`, `.lp-toc`, `.lp-cross`, `.lp-footer`, `.lp-hero__meta`; reset `.lp-page`, `.lp-layout`, `.lp-content` to white background, black text, single column, no shadows/radii/max-width constraints; prose font size ~11pt and links black; `break-inside: avoid` for headings where helpful.

- [ ] **Step 2: Run focused tests, full frontend tests, build, and targeted lint**

Run from `frontend`:
- `npx.cmd vitest run src/components/legal src/pages/legal src/pages/public/PublicPages.test.jsx` -> PASS.
- `npm.cmd test` -> all files pass.
- `npm.cmd run build` -> succeeds.
- `npx.cmd eslint src/components/legal src/pages/legal` -> clean.

- [ ] **Step 3: Visual, reduced-motion, and axe verification**

Use the running preview at `http://localhost:5174` for `/terms` and `/privacy`:
- Capture and inspect desktop 1440px, mobile 390px, and mobile 320px in light and dark mode.
- Confirm zero axe WCAG 2.2 AA and best-practice violations, document width equals viewport, readable contrast, visible focus states, and no page errors from these pages.
- Confirm TOC link click lands the target heading below the sticky header and mobile TOC strip, active TOC `aria-current` follows scrolling, reading progress bar is visible, and mobile TOC scrolls horizontally without widening the page.
- Confirm reduced motion still shows all content and progress updates instantly, and print media hides chrome/navigation/cross card/footer actions while keeping legal content readable.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles/legal.scss frontend/src/styles/index.scss
git commit -m "feat(legal): style Terms and Privacy reading experience in v7"
```
