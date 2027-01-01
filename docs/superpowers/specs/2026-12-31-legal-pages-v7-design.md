# Legal Pages v7 Redesign Design (Terms and Privacy)

Date: 2026-12-31

## Intent

Extend the approved v7 public design to the two long-form legal documents at `/terms` (17 sections) and `/privacy` (9 sections), making them easier to read and navigate without changing the legal wording. Both pages should feel calm, trustworthy, and premium: blue and white in light mode, blue on near-black in dark mode, with a shared reading system and print support.

## Scope

- Add `frontend/src/components/legal/LegalLayout.jsx` and `LegalLayout.test.jsx`.
- Refactor `frontend/src/pages/legal/TermsOfService.jsx` and `frontend/src/pages/legal/PrivacyPolicy.jsx` to use `LegalLayout` while keeping every section's legal text unchanged.
- Add `frontend/src/pages/legal/LegalPages.test.jsx`.
- Add `frontend/src/styles/legal.scss` and import it from `src/styles/index.scss`.
- Preserve H1 text `Terms of Service` and `Privacy Policy` and all existing section ids.

## Non-goals

- No changes to legal wording, obligations, contact details, or section order.
- No backend, API, dependency, or image changes.
- No redesign of other pages, public chrome, or the account deletion flows.
- No invented effective dates, version numbers, legal entity names, or addresses beyond existing subtitles.

## Approaches Considered

### A. Shared v7 legal reading layout (chosen)

One `LegalLayout` component and `legal.scss` used by both documents: compact v7 hero with title, plain subtitle, and section count; reading progress bar; sticky table of contents on desktop that becomes a horizontal quick-jump strip on mobile; active-section highlighting; improved long-form typography; cross-document card; closing actions; print styles; dark mode and reduced motion.

### B. Minimal visual restyle

Keep the single-column DOM and restyle typography and footer only. Rejected because navigating 17 long sections remains hard and there is no shared legal reading experience.

### C. Separate bespoke legal pages

Design each page separately. Rejected because both documents need the same reading system and duplicating the layout adds maintenance cost.

## Decisions

- `LegalLayout` props:
  - `eyebrow: string` (`Legal`)
  - `title: string` (`Terms of Service` or `Privacy Policy`)
  - `subtitle: string`
  - `sections: Array<{ id: string, title: string }>`
  - `otherDocument: { title, description, to, cta }`
  - `children`: the existing `<article className="prose">...</article>` JSX content
- Subtitles (broken separator characters replaced with plain punctuation):
  - Terms: `Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana.`
  - Privacy: `Handy Grid, Anaji, Takoradi, Western Region, Ghana. Data Protection Act, 2012 (Act 843).`
- Hero: compact legal hero inside the public chrome with eyebrow `Legal`, H1, subtitle, and a meta pill showing `${sections.length} sections`. No marketing CTA clutter; restrained ambient blue background and CSS only.
- Reading progress: a thin sticky bar at the top of the page under the public header, driven by `useScrollProgress` on the page root with `fromTop: true`, `transform: scaleX(...)`, `aria-hidden="true"`, no layout-thrashing width animation.
- Table of contents: one `<nav aria-label="On this page" className="lp-toc">` with `On this page` heading and links to `#section-id`. Desktop: sticky left column. Mobile (<= 980px): horizontal quick-jump strip with overflow-x auto. Active section uses `aria-current="location"`; tracked with `IntersectionObserver` when available, defaulting to the first section (jsdom falls back to first section).
- Layout: `.ln-wrap` grid with TOC/sidebar and content; legal prose uses the existing `<article className="prose">` structure; each section gets `scroll-margin-top` so anchor jumps clear the sticky header and mobile TOC.
- Cross-document card after the article:
  - Terms -> Privacy Policy: `See how we collect, use, share, and protect personal data.`, link `Read the Privacy Policy` to `/privacy`.
  - Privacy -> Terms of Service: `Read the rules for using Handy Grid, bookings, payments, and provider conduct.`, link `Read the Terms of Service` to `/terms`.
- Closing actions: `Back to sign in` to `/auth/login` (primary), `Contact support` to `/contact` (ghost).
- Page metadata via `usePageMeta`: Terms title `Terms of Service`; Privacy title `Privacy Policy`; descriptions grounded in existing document purpose.
- Legal text stays unchanged. Only the outer header/subtitle/footer wrappers, section arrays for TOC, and `usePageMeta` are added. Existing broken separator characters in the old subtitle are replaced by the new plain subtitle.

## Table of Contents Data

Terms sections (id, title):
- `using-handy-grid` / `1. Using Handy Grid`
- `your-account` / `2. Your Account`
- `marketplace-role` / `3. Our Role as a Marketplace`
- `provider-verification` / `4. Provider Verification`
- `services-pricing` / `5. Services and Pricing`
- `bookings` / `6. Bookings, Job Progress, and Cancellations`
- `payments` / `7. Payments, Commissions, and Payouts`
- `subscriptions` / `8. Optional Subscriptions`
- `promotions` / `9. Promotions`
- `reviews` / `10. Reviews`
- `acceptable-use` / `11. Messaging and Acceptable Use`
- `reports` / `12. Reports, Suspension, and Closing Your Account`
- `intellectual-property` / `13. Content and Intellectual Property`
- `privacy` / `14. Privacy`
- `disclaimers` / `15. Disclaimers, Liability Limits, and Indemnity`
- `general` / `16. General Provisions`
- `governing-law` / `17. Governing Law, Disputes, Updates, and Contact`

Privacy sections (id, title):
- `who-we-are` / `1. Who We Are`
- `what-data` / `2. What Data We Collect`
- `how-why` / `3. How and Why We Use Your Data`
- `who-share` / `4. Who We Share Data With`
- `protection` / `5. How We Protect Your Data`
- `rights` / `6. Your Rights`
- `cookies` / `7. Cookies and Browser Storage`
- `children` / `8. Children`
- `changes` / `9. Changes and Contact`

## Page Design

- Page-scoped `lp-` namespace with route wrapper override `.hg-route-enter:has(> .lp-page) { max-width: none; padding: 0 !important; }`.
- Hero: compact, calm editorial panel with ambient blue radial background, eyebrow, Fraunces H1, subtitle, section-count pill; no image.
- Progress bar: sticky 3px sky/navy bar under the header using `scaleX` from a CSS custom property, subtle.
- Desktop layout: left sticky TOC card (`top: 6rem`) with `On this page` label and section links; right article prose column max-width about 48rem with generous line-height and clear heading hierarchy. Active TOC link has sky/navy accent, subtle background, and left border indicator.
- Mobile: single column; TOC becomes a sticky horizontal strip under the header with scrollable chips; article follows; selected chip auto-styled from `aria-current`.
- Prose typography: H2 Fraunces display clamp around 1.5 to 1.9rem with top spacing, paragraphs 1rem/1.75 color `--hg-fg-muted`, strong text `--hg-fg`, lists with readable spacing and custom sky markers, inline `code` pills using muted background and safe wrapping, horizontal rules and links styled with accent colors.
- Cross-document card: raised or tinted surface with eyebrow `Related document`, title, description, and `.ln-btn` link.
- Footer: flex row with `Back to sign in` and `Contact support`, wrapping on mobile.
- Dark mode: tokens plus explicit overrides for hero, TOC card/chips, prose code, cross card, footer; TOC anchors override the legacy dark link rule with sufficient specificity; `.lp-page a.ln-btn:not(.btn)` keeps its own label colors.
- Reduced motion: progress/hover transitions disabled; no scroll-hidden content; legal content always immediately visible.
- Print: `@media print` hides public header/footer via selectors `.ln-header, .ln-footer`, hides TOC, progress bar, cross card, footer actions; forces light readable text, removes shadows/rounded floating cards, and collapses layout to a single column.

## Accessibility and Performance

- One H1, semantic sections with H2s, TOC `<nav aria-label="On this page">` with `aria-current="location"` on the active link.
- Anchor targets get `scroll-margin-top` so sticky header and mobile TOC do not cover headings.
- Visible focus states on TOC links, cross-link, and footer actions; touch targets at least 44px.
- No horizontal overflow from 320px upward; long legal words and code wrap with `overflow-wrap: anywhere`.
- No images or dependencies; IntersectionObserver and scroll progress clean up listeners/observers on unmount.

## Verification

- `LegalLayout.test.jsx`: renders H1, subtitle, section count pill, TOC heading and all section links with matching hrefs, first TOC link `aria-current="location"`, children rendered, other-document title/description/link, footer links to `/auth/login` and `/contact`, progress bar hidden from AT.
- `LegalPages.test.jsx`: Terms renders 17 sections and Privacy 9; H1s preserved; all TOC link hrefs match every section id and heading title; spot-check preserved legal text (`17. Governing Law...`, `privacy@handygrid.com`, `support@handygrid.com`, section count pills); cross-links point to the other document; footer actions present; document title set by `usePageMeta`.
- Existing `PublicPages.test.jsx` legal heading assertions and router test pass.
- Full frontend tests and production build; targeted ESLint clean.
- Playwright visual and axe checks at desktop 1440 and mobile 390/320, light and dark, reduced motion: zero violations, no horizontal overflow, TOC sticky/horizontal behavior, active TOC update on scroll, progress bar visible, anchor jumps land below header/TOC, print media hides chrome. Preview server remains at `http://localhost:5174`.
