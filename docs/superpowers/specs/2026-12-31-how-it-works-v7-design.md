# How It Works v7 Redesign Design

Date: 2026-12-31

## Intent

Extend the approved v7 public design to `/how-it-works`, making it the deeper customer journey destination that the home page `StepsPath` sends people to. It should feel premium and clearly explain how booking, escrow, verification, and support work for customers in Takoradi and nearby towns. Light mode stays blue and white; dark mode uses blue on near-black. Motion follows the same premium, purposeful standard as the service detail page: Apple-style reveals and scroll progression, Linear-like clarity, Airbnb-like readability, and no heavy dependencies.

## Scope

- Redesign `frontend/src/pages/public/HowItWorksPage.jsx`.
- Add page-scoped styles in `frontend/src/styles/how-it-works.scss` and import them from `src/styles/index.scss`.
- Add focused components under `frontend/src/components/how-it-works/` for the journey path and FAQ accordion if they keep the page readable and testable.
- Add and update frontend tests for the new page behavior.
- Preserve the page H1 text `How HANDY GRID Works in Takoradi` so the existing public page test and SEO intent remain stable.

## Non-goals

- No backend or API changes.
- No new runtime dependencies or animation libraries.
- No provider onboarding section; `/for-providers` owns that story.
- No redesign of the already-approved landing page, `StepsPath`, browse page, service detail page, auth pages, or public chrome.
- No invented statistics, fake reviews, or new unapproved claims. Use existing approved platform messaging and capabilities.

## Approaches Considered

### A. Focused customer journey (chosen)

Build a dedicated customer-facing page: v7 hero, deeper scroll-linked booking journey, escrow and payment safety section, verification and trust section, accessible FAQ accordion, and closing CTA. Keeps the page focused on customers and complements `/for-providers`.

### B. Full journey including providers

Same as A plus a provider onboarding and verification path. Rejected because it overlaps `/for-providers` and makes the customer story longer and less focused.

### C. Existing content only

Keep the current three steps, guarantee card, and three FAQ answers, then restyle and add motion. Rejected because the page would remain thin for the "See the full journey" destination from the landing page.

## Decisions

- Page sits inside the existing v7 public header and footer (`AppLayout`) and uses a `hiw-` class namespace.
- Content is static and honest; no data fetching is required on this page.
- The journey is expanded to four customer steps based on existing product capabilities:
  1. Find a service: search by trade and locality, and compare instant booking with booking requests.
  2. Choose a professional: compare real provider profiles, service checklists, credentials, and verified customer reviews.
  3. Book and pay into escrow: pick a date and pay through MTN MoMo, Telecel Cash, or card, with funds held securely.
  4. Chat, track, and approve: message the provider in-app, follow the job, and confirm completion so payment is released.
- Escrow section explains the protected booking flow: funds held, work completed, customer approval, provider paid. Keep the Protected Booking Guarantee points: unique dispatch reference, arrival window updates, 30-day workmanship follow-up support, and MTN MoMo, Telecel Cash, and card escrow.
- Trust section explains provider checks: Ghana Card identity verification, trade credential checks, local reference screening, and real customer reviews. Include the existing note that a cancelled booking or dispute returns escrow funds.
- FAQ accordion has five items: the existing three questions about verification, Mobile Money escrow, and covered areas, plus two based on real capabilities: choosing instant booking or requesting a time, and keeping in touch after booking. The first item is open by default; opening another closes the previous one.
- Closing CTA offers `Browse services` to `/services` and `Create an account` to `/auth/register`.

## Page Design

- Top: v7 hero with eyebrow, the preserved H1, short lede, two actions, three trust chips, restrained ambient background or CSS art, and a scroll cue.
- Journey section: sticky editorial intro and progress rail on desktop, single-column path on mobile. Each step has a numbered node, icon, title, description, and short meta label. Scroll progress fills the rail and marks steps done or active, following the existing `StepsPath` behavior but with page-specific styling and four steps.
- Escrow section: high-contrast navy/blue panel with a four-stage payment flow, payment method chips, and the guarantee points. Works in both light and dark mode without looking like a generic Bootstrap card.
- Trust section: a grid of verification checks and trust outcomes with icons and short descriptions.
- FAQ: accessible accordion with native buttons, `aria-expanded`, `aria-controls`, linked panels, hidden closed answers, and a rotating chevron. Open panels play a short fade/rise animation unless reduced motion is requested.
- Closing CTA: premium panel with headline, short copy, and primary/secondary actions.
- Motion: transform and opacity based reveals, scroll-linked journey rail, subtle hover and press feedback, and smooth anchor scrolling disabled under reduced motion. Reduced motion shows the final state immediately.

## Accessibility and Performance

- One H1, semantic section headings in order, landmark sections with `aria-labelledby`.
- FAQ buttons are keyboard operable native buttons with visible focus states and panels hidden from assistive tech when closed.
- Touch targets at least 44px; no horizontal overflow from 320px upward.
- Dark mode fixes specific enough to beat the legacy dark link rule, as on the service detail page.
- Reduced motion disables reveals, scroll-linked transforms, accordion animation, and smooth scrolling.
- No extra runtime dependencies and no layout-thrashing scroll handlers.

## Verification

- Page tests: preserved heading, hero and CTA links, all four journey steps, escrow stages and payment methods, trust points, five FAQ items, accordion open/close behavior and ARIA state, final CTA links.
- Keep the existing static public page heading test passing.
- Frontend full test suite and production build.
- Targeted ESLint on changed files.
- Playwright visual and axe check at desktop and mobile in light and dark mode: zero violations, no horizontal overflow, readable contrast, reduced-motion check.
