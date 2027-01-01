# For Providers v7 Redesign Design

Date: 2026-12-31

## Intent

Extend the approved v7 public design to `/for-providers` and turn it into a complete provider recruitment and onboarding landing page. It should explain why local professionals should join, how approval works, what tools they get, and how to create an account, using only existing approved claims and real product capabilities. Light mode is blue and white; dark mode is blue on near-black. Motion stays purposeful and reduced-motion safe.

## Scope

- Redesign `frontend/src/pages/public/ForProvidersPage.jsx`.
- Add `frontend/src/components/for-providers/ProviderFaq.jsx` and its test for the provider FAQ accordion.
- Add `frontend/src/pages/public/ForProvidersPage.test.jsx`.
- Add page-scoped styles in `frontend/src/styles/for-providers.scss` and import them from `src/styles/index.scss`.
- Preserve the H1 text `Grow Your Trade Across Takoradi, Sekondi & Tarkwa` and make `/for-providers#approval` resolve to a real approval section.

## Non-goals

- No backend or API changes.
- No new dependencies, new images, or fake earnings, commission percentages, provider counts, or testimonials.
- No redesign of the legacy `TrustAndProviderSections` component; it remains available for any older route that still imports it.
- No redesign of landing, browse, service detail, How It Works, About, Contact, auth, or public chrome.
- Do not claim features not present in the product or existing approved copy.

## Approaches Considered

### A. Full provider landing page (chosen)

Hero, why join, approval process at `#approval`, workspace tools overview, provider FAQ accordion, and closing CTA. Complete, focused on providers, and fixes the missing footer anchor target.

### B. Focused recruitment page

Hero, why join, approval steps, and CTA only. Rejected because it leaves the provider workspace and common questions unexplained.

### C. Restyle existing content

Keep the current hero and shared trust-plus-provider sections. Rejected because consumer trust pillars are a weak fit for providers and `#approval` would still be missing.

## Decisions

- Page sits inside the existing v7 public header and footer (`AppLayout`) and uses an `fp-` class namespace.
- Content is static except the FAQ accordion and the hero photo parallax.
- Hero:
  - Eyebrow `For Skilled Artisans & Specialists`
  - H1 `Grow Your Trade Across Takoradi, Sekondi & Tarkwa`
  - Lede `Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer.`
  - Primary link `Create a provider account` to `/auth/register/provider`
  - Ghost link `Sign in` to `/auth/login`
  - Chips `Keep your own schedule`, `Escrow-secured payments`, `Build verified reviews`
  - Real local photo `images/provider_opportunity_ghana_1794927093790.jpg`, alt `A Ghanaian service provider at work`, with caption `For local professionals across Sekondi-Takoradi` and a subtle scroll parallax.
- Why join section:
  - Eyebrow `Why join HANDY GRID`
  - H2 `Built to help local professionals get found and get paid.`
  - Lede `HANDY GRID brings customers who are ready to book, gives you a verified profile that shows your standards, and keeps payments protected from booking to sign-off.`
  - Four benefit cards:
    - `Get discovered by nearby customers` / `Your verified profile, services, prices, and reviews appear to customers searching across Sekondi-Takoradi.` (`Search` or `MapPin` icon; `Sparkles` available)
    - `Manage your work in one place` / `Keep your calendar, services, and prices in one place, and message customers in-app.` (`CalendarCheck`)
    - `Get paid through escrow` / `Payments are held securely and released after the customer approves completed work, with wallet and payout tracking.` (`ShieldCheck` or `Lock`)
    - `Build lasting trust` / `Grow a review history from completed, verified jobs and show customers your verified credentials.` (`Star` or `BadgeCheck`)
- Approval section `id="approval"`:
  - Eyebrow `Approval process`
  - H2 `How to become a verified provider`
  - Lede `Every provider is reviewed before appearing on the marketplace, so customers can book with confidence.`
  - Four numbered steps:
    1. `Create your provider account`: `Register as a provider and tell us which trades you offer across Sekondi-Takoradi.`
    2. `Complete your profile and verification`: `Add your display name, headline, experience, services, and submit your Ghana Card, trade credentials, and local references for vetting.`
    3. `Get approved and publish your services`: `Once our Takoradi vetting team approves your profile, publish your services, prices, and availability.`
    4. `Receive bookings and get paid`: `Respond to instant bookings or customer requests, message customers in-app, and receive escrow-protected payouts after completed work.`
- Workspace section:
  - Eyebrow `Your provider workspace`
  - H2 `Everything you need to run your trade in one place.`
  - Lede `From the first enquiry to payout, your services, schedule, bookings, messages, and reviews stay together.`
  - Four tool cards:
    - `Services and prices`: `List the services you offer, describe what is included, and set clear prices or quote-based work.`
    - `Availability`: `Set when you can work so customers can book eligible time slots or send a request.`
    - `Bookings and messages`: `Manage booking requests, message customers in-app, and keep track of job status and arrival updates.`
    - `Wallet, payouts, and reviews`: `Track escrow payments, manage payouts to Mobile Money or bank, and build reviews from completed jobs.`
- Provider FAQ section:
  - Eyebrow `Provider questions`
  - H2 `Frequently asked questions for providers`
  - Five single-open accordion items (first open by default):
    - `What does it cost to join HANDY GRID?` / `There are zero subscription fees. You pay only on completed bookings.`
    - `How are providers verified?` / `Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.`
    - `How and when do I get paid?` / `Customer payments are held in escrow and released after the customer approves completed work. Payouts go directly to your MTN MoMo or bank account, and you can track wallet activity in your dashboard.`
    - `Who decides my prices?` / `You set your own prices for the services you list, whether fixed prices or quote-based work.`
    - `Which areas can I serve?` / `HANDY GRID serves Sekondi-Takoradi and nearby towns including Takoradi, Sekondi, Anaji, Effiakuma, Kwesimintsim, and Tarkwa. Set your locality and availability to match where you work.`
- Closing CTA:
  - H2 `Ready to grow your trade on HANDY GRID?`
  - Copy `Create your provider account, complete verification, and start receiving bookings from customers across Sekondi-Takoradi.`
  - Primary link `Create a provider account` to `/auth/register/provider`
  - Ghost link `Contact support` to `/contact`

## Page Design

- Full-bleed v7 hero with ambient blue gradients, two-column copy and real provider photo framed in a dark navy card with a glass caption and subtle scroll parallax. Collapses to one column below 900px with the photo below the copy at a comfortable aspect ratio.
- Why join section: editorial split with heading/copy/anchor link on the left and a 2x2 benefit card grid on the right. Collapses to single column below 960px.
- Approval section on a tinted background: four numbered step cards with a connecting vertical/desktop sequence, clear step eyebrow, icon tile, title, and description. `id="approval"` gets `scroll-margin-top: 5.5rem`.
- Workspace section: bento-style four-card grid with icon tiles, titles, and descriptions, collapsing to two columns then one on small screens.
- FAQ section: editorial two-column layout with intro and a provider-specific accessible accordion using `fp-faq` classes, same single-open behavior as How It Works: native buttons, `aria-expanded`, `aria-controls`, hidden closed panels, rotating chevron, focus-visible, open animation gated by reduced motion.
- Closing CTA: dark navy gradient panel with centered title/copy and two actions, white primary button and white-text ghost button with sky border.
- Motion: hero image parallax, reveals, hover card lift, FAQ open animation, button arrow movement. All disabled under reduced motion.

## Accessibility and Performance

- One H1, semantic sections with `aria-labelledby`, ordered headings H2/H3.
- Provider FAQ accordion uses native buttons, labelled regions, hidden closed panels, and unique ids.
- Visible focus states, touch targets at least 44px, no horizontal overflow from 320px upward, wrapping for long step/card/FAQ text.
- Dark mode link specificity handles `.ln-btn` anchors; dark CTA and provider panel buttons keep high contrast.
- Reduced motion disables parallax, hover travel, animations, and transform transitions.
- Hero image uses `ResilientImage` fallback and alt text; no new assets or dependencies.

## Verification

- `ProviderFaq.test.jsx`: all questions render, first open, switching closes previous, repeated click closes, trigger/panel ids linked.
- `ForProvidersPage.test.jsx`: preserved H1, hero links/chips/image/caption, four benefit cards, `#approval` section id and four steps, four workspace cards, FAQ heading and five items with toggle behavior, closing CTA links, old shared consumer trust headings absent.
- Existing `PublicPages.test.jsx` heading assertion passes.
- Full frontend tests and production build; targeted ESLint clean.
- Playwright visual and axe checks at desktop 1440, mobile 390 and 320, light and dark, reduced motion: zero violations, no horizontal overflow, image loaded or fallback clean, anchor `#approval` lands below the header, FAQ interaction and dark contrast verified.
