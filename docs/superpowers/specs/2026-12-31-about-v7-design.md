# About v7 Redesign Design

Date: 2026-12-31

## Intent

Extend the approved v7 public design to `/about`, turning it into the trust and brand story page for HandyGrid. It should explain why the marketplace exists, show the standards behind every booking, share real customer stories with local photography, welcome providers without duplicating `/for-providers`, and give visitors a clear next step. Light mode is blue and white; dark mode is blue on near-black. Motion follows the same premium, purposeful standard as the service detail and How It Works pages.

## Scope

- Redesign `frontend/src/pages/public/AboutPage.jsx`.
- Add page-scoped styles in `frontend/src/styles/about.scss` and import them from `src/styles/index.scss`.
- Add `frontend/src/pages/public/AboutPage.test.jsx`.
- Reuse existing local images under `public/images/`, existing `TESTIMONIALS` data, existing `ResilientImage`, icons, `Reveal`, and motion hooks.
- Preserve the H1 text `Raising Trust & Reliability Across Sekondi-Takoradi` so the existing public page assertion and SEO intent remain stable.

## Non-goals

- No backend or API changes.
- No new runtime dependencies or animation libraries.
- No invented statistics, team names, office addresses, awards, or customer quotes.
- No redesign of the legacy marketplace components used by `/for-providers`; About stops importing them, but they remain intact for other routes.
- No redesign of landing, browse, service detail, How It Works, auth, or public chrome.

## Approaches Considered

### A. Full brand story and trust page (chosen)

Add a mission and why section grounded in existing site copy, keep the five trust pillars and 30-day assurance highlight, present the three existing testimonials with their local photos in an editorial layout, keep a compact provider invitation band, and close with a strong customer CTA.

### B. Existing content only

Keep the current sections and only restyle them. Rejected because the About page still lacks a clear brand story and would feel like a restyled marketing stack.

### C. Trust and stories only

Drop the provider invitation card. Rejected because About is a natural secondary entry point for local professionals, and a compact band can serve them without competing with `/for-providers`.

## Decisions

- Page sits inside the existing v7 public header and footer (`AppLayout`) and uses an `ab-` class namespace.
- Content is static; no API fetching is required.
- Hero uses the existing local plumber photo `images/hero_real_human_takoradi_1794929542762.jpg` with alt text `Smiling local plumber repairing a kitchen tap in Takoradi`, plus a restrained parallax and reveal, no fake stats.
- Hero copy:
  - Eyebrow `About HANDY GRID`
  - H1 `Raising Trust & Reliability Across Sekondi-Takoradi`
  - Lede `HANDY GRID is a Ghana-first marketplace built to make local services easier to find, easier to compare, and safer to book. We connect households and businesses across Sekondi-Takoradi with verified local professionals.`
  - Actions `Find a service` to `/services` and `How it works` to `/how-it-works`
  - Chips `Local to Sekondi-Takoradi`, `Verified local providers`, `Escrow-protected payments`
- Mission section:
  - Eyebrow `Our mission`
  - H2 `Built for accountability, safety, and everyday convenience.`
  - Paragraphs:
    - `Finding dependable tradespeople should not depend on guesswork or last-minute phone calls. HANDY GRID brings structure, verified profiles, and reliable standards to local services across Takoradi and its environs.`
    - `We are building a Ghana-first marketplace where customers can see who they are hiring, what a service includes, and how payment is protected before they commit. For local professionals, HANDY GRID opens a steady channel to nearby customers without relying on word of mouth alone.`
  - Highlight card `30-Day Service Assurance`: `If an issue arises with a completed repair booked through HANDY GRID, our support team coordinates a prompt follow-up resolution.`
- Trust pillars section:
  - Eyebrow `What you can count on`
  - H2 `Trust built into every booking.`
  - Five existing pillars, keeping their existing approved copy:
    - `Verified Service Providers`: `Every artisan completes Ghana Card identity verification, skill certification checks, and reference screening before listing.`
    - `Secure Escrow Payments`: `Pay safely via MTN Mobile Money, Telecel Cash, or Visa/Mastercard. Funds are released only once your service is completed.`
    - `Transparent Ratings & Reviews`: `Read unedited reviews and compare verified credentials from confirmed customers in your locality.`
    - `Easy Scheduling & Booking`: `Select your preferred date and time slot in under two minutes with real-time SMS and WhatsApp confirmation.`
    - `Reliable Local Support`: `Our Takoradi-based customer care team is ready seven days a week to assist with rescheduling or workmanship guarantees.`
  - Layout is a bento-style grid: three cards on the top row, two wider cards below on desktop, collapsing cleanly to two then one column.
- Customer stories section:
  - Eyebrow `Customer stories`
  - H2 `Trusted by Households and Businesses Across Takoradi & Environs`
  - Reuse the three `TESTIMONIALS` entries, their names, roles, localities, service used, ratings, quotes, and existing local portrait images. Each rating is exposed as `role="img"` with a label like `5 out of 5 stars`.
  - Cards are editorial and premium, with portrait media, quote, name, role/locality, and a service-used tag.
- Provider invitation band:
  - Eyebrow `For skilled artisans and specialists`
  - H2 `Turn your skills into opportunities.`
  - Copy from the current page: `Join skilled plumbers, electricians, hairstylists, tutors, caterers, and mechanics across Sekondi-Takoradi receiving steady, verified customer bookings in their neighbourhood.`
  - Existing benefit points:
    - `Zero subscription fees. Pay only on completed bookings`
    - `Direct next-day payouts to your MTN MoMo or bank account`
    - `Verified digital profile to build lasting customer trust`
  - Image `images/provider_carpenter_clean_1794928920701.jpg` with alt `Ghanaian carpenter measuring timber at a sunlit workshop bench`.
  - Actions: `Join as a provider` to `/auth/register/provider` and `Why join HANDY GRID` to `/for-providers`.
- Closing CTA:
  - H2 `Your next trusted professional is just a click away.`
  - Copy from the current page: `Browse verified specialists across Sekondi-Takoradi, read confirmed customer reviews, and schedule help at your convenience.`
  - Actions: `Find a service` to `/services` and `Contact support` to `/contact`.

## Page Design

- Top: v7 hero with copy and real local photo. The photo panel carries a subtle scroll parallax, soft navy/sky frame, and a glass caption card `Built in Takoradi for local households and businesses`.
- Mission section: editorial two-column split. Large serif heading and grounded copy on the left, a highlighted 30-day assurance card with ShieldCheck icon on the right, on a quiet background with restrained ambient glow.
- Trust pillars: alternating section background, bento grid of five cards with icon tiles and clear titles. Cards lift subtly on hover.
- Customer stories: section on a tinted background with three premium portrait cards. First card can carry a slightly stronger visual anchor while staying part of one grid. Hover lifts card and scales image subtly.
- Provider band: dark navy split panel with copy and benefit list on the left, local carpenter photo on the right with a slow scroll-linked scale, and clear primary and ghost actions.
- Closing CTA: premium navy panel with headline, short copy, and two actions, matching the v7 public CTA language.
- Motion: reveals with stagger, subtle hero media parallax, provider media scale, card hover lift, and smooth transitions. Transform and opacity only, disabled under reduced motion. No global smooth scroll override is added; the existing global route-scroll reset fix remains intact.

## Accessibility and Performance

- One H1, semantic sections with `aria-labelledby`, ordered heading levels.
- Star ratings use `role="img"` with labels, quotes use `blockquote`, images have meaningful alt text or ResilientImage fallback.
- Visible focus states, keyboard-safe links, touch targets at least 44px, no horizontal overflow from 320px upward.
- Dark mode link specificity handles the legacy pale-blue anchor rule for `.ln-btn` links.
- Reduced motion disables parallax, scale, reveals, and hover travel.
- Existing local images are served from `/images`, lazy-loaded below the fold, with width constrained by CSS aspect ratios to avoid layout shift.

## Verification

- Page tests for preserved heading, hero links and chips, mission and assurance content, five trust pillars, three testimonials with names, quotes, images, ratings, provider band links and benefits, closing CTA links.
- Existing `PublicPages.test.jsx` heading assertion still passes.
- Full frontend tests and production build.
- Targeted ESLint clean.
- Playwright visual and axe checks at desktop and mobile (390 and 320), light and dark, reduced motion: zero violations, no horizontal overflow, images loaded, parallax disabled under reduced motion.
