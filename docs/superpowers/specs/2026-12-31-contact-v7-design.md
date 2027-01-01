# Contact v7 Redesign Design

Date: 2026-12-31

## Intent

Extend the approved v7 public design to `/contact` and turn it into a useful support entry point. It should clearly show how to reach the Takoradi support desk, explain what to expect, and let a visitor prepare a structured support email without pretending a backend message was sent. Light mode stays blue and white; dark mode uses blue on near-black. Motion stays purposeful and reduced-motion safe.

## Scope

- Redesign `frontend/src/pages/public/ContactPage.jsx`.
- Add a small client-side helper `frontend/src/utils/supportMailto.js` for building and opening the support `mailto:` link.
- Add `frontend/src/pages/public/ContactPage.test.jsx`.
- Add page-scoped styles in `frontend/src/styles/contact.scss` and import them from `src/styles/index.scss`.
- Preserve existing support fallback constants from `siteConfig.contact` (`support@handygrid.com`, existing office fallback, existing reply time) and the H1 text `Get in Touch With HANDY GRID Takoradi`.

## Non-goals

- No backend, API, SMTP, Brevo, or storage changes.
- No fake ticket reference, fake success state, or localStorage inquiry store.
- No new dependencies or image assets.
- No redesign of the legacy customer contact page or other pages/chrome.
- Do not change the `siteConfig` contact placeholders in this slice.

## Approaches Considered

### A. Mailto contact form (chosen)

V7 hero, support cards, a validated form that builds a prefilled support email and opens the visitor's email app, an honest fallback link if the app does not open, and quick links to self-service pages.

### B. Info-only redesign

Hero, support cards, and quick links without a form. Rejected because it leaves visitors to copy the email address manually and is a weaker contact experience.

### C. Real backend contact form

Add an API endpoint and delivery integration. Rejected for this slice because it needs SMTP/Brevo configuration, storage and abuse-prevention decisions, and backend scope.

## Decisions

- Page sits inside the existing v7 public header and footer (`AppLayout`) and uses a `ct-` class namespace.
- Support constants:
  - `SUPPORT_EMAIL = siteConfig.contact.email || 'support@handygrid.com'`
  - `SUPPORT_ADDRESS = siteConfig.contact.address || 'Handy Grid, Accra, Ghana'` (existing fallback kept unchanged)
  - `SUPPORT_HOURS = siteConfig.contact.hours || 'We reply within 2 business days.'`
  - `SUPPORT_PHONE = siteConfig.contact.phone`
- Hero:
  - Eyebrow `Takoradi Support Desk`
  - H1 `Get in Touch With HANDY GRID Takoradi`
  - Lede `Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Our local team responds promptly.`
  - Primary anchor `Send a message` to `#contact-form`, with the same focus-and-scroll pattern as How It Works (smooth when motion is allowed, instant under reduced motion, moves focus to the form section).
  - Secondary link `Email support` to `mailto:${SUPPORT_EMAIL}?subject=Handy%20Grid%20support`
  - Chips: `Booking help`, `Provider verification`, `Partnerships`
  - Decorative CSS support art with a mail icon and floating labels, hidden below 860px.
- Support cards (in a right-hand aside on desktop, below the form on mobile):
  - `Email support`: Mail icon, visible mailto link for `SUPPORT_EMAIL`, and `Email us` link to `mailto:${SUPPORT_EMAIL}?subject=Handy%20Grid%20support`.
  - `Office`: MapPin icon, `SUPPORT_ADDRESS`, and `SUPPORT_PHONE` when set.
  - `Support hours`: Clock icon, `SUPPORT_HOURS`.
- Quick links card `Before you write`: copy `Many questions are covered on the How It Works page. Signed-in customers can also manage bookings from their dashboard.`; links `How It Works` to `/how-it-works`, `Browse services` to `/services`, and `Sign in` to `/auth/login`.

## Contact Form Design

- Section `id="contact-form"` with `tabIndex={-1}` and `aria-labelledby="ct-form-title"`.
- Heading block: eyebrow `Send a message`, H2 `How can we help?`, lede `Share a few details and we will prepare an email to our Takoradi support desk. This opens your email app; nothing is sent until you press send there.`
- Fields, all with visible labels, static ids, and error links:
  - `Your name` text input, autoComplete `name`, required.
  - `Email address` email input, autoComplete `email`, required, basic email pattern.
  - `What is this about?` select with default `Booking help` and options `Booking help`, `Provider verification`, `Account and payments`, `Partnership or general question`.
  - `Message` textarea, rows 5, required and at least 10 non-whitespace characters.
- Form uses `noValidate` and client-side validation. Invalid submit shows field-level error messages (`role="alert"` or live region), sets `aria-invalid` and `aria-describedby` on invalid fields, focuses the first invalid field, and does not open mailto.
- Valid submit uses `buildSupportMailto({ supportEmail, name, email, topic, message })`:
  - Subject: `HandyGrid support: ${topic}`
  - Body lines: `Name: ...`, `Email: ...`, `Topic: ...`, blank line, message.
  - URL: `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
- Calls `openMailto(href)` (sets `window.location.href = href`), then shows a `role="status"` panel:
  - `Your email draft is ready.`
  - Copy `If your email app did not open, use the link below.`
  - Anchor `Open your email app` with the generated href.
- Editing any field after a valid submit clears the draft status so the fallback link never points to stale input.
- Helper module exports:
  - `buildSupportMailto({ supportEmail, name, email, topic, message }) -> string`
  - `openMailto(href) -> void`
- No spam protection or analytics; no server request.

## Page Design

- Full-bleed v7 hero with ambient blue gradients, two-column copy and CSS mail-support art (hidden on mobile).
- Contact section with two-column layout: form card on the left, support cards and quick links stacked on the right. Mobile collapses to form first, then support cards, then quick links.
- Form card: white raised surface, rounded 1.5rem border, clear field styling (full width inputs, focus rings), primary full-width submit button, inline errors in danger color, draft-ready panel in primary tint.
- Support cards: compact raised cards with icon tiles, titles, bodies, and accessible links. Hover lift subtle.
- Quick links card: tinted surface with three pill/ghost links, wrapping on small screens.
- Closing line inside the page or in the aside reinforcing existing response expectation, no invented phone number or address.
- Motion: hero reveal, staggered section reveals, subtle card hover, draft status fade/rise; reduced motion disables all transforms/animations.
- Dark mode tokens plus specific overrides for cards, hero, fields, and `[data-bs-theme='dark'] .ct-page a.ln-btn:not(.btn) { color: var(--ln-btn-fg); }`; plain support links in dark mode use readable sky token and wrap safely.
- Reduced motion block disables hover travel, animations, and smooth anchor scrolling behavior (handled by JS too).

## Accessibility and Performance

- One H1, ordered H2/H3 headings, labelled sections and aside.
- Every field has a label, error states are announced and programmatically linked, first invalid field receives focus.
- Draft-ready status uses `role="status"`; fallback mailto link is keyboard accessible.
- Focus-visible styles on inputs, select, textarea, buttons, and links; touch targets at least 44px.
- No horizontal overflow from 320px upward; long email addresses and messages wrap safely.
- No images or extra dependencies; tiny client-side helper only.

## Verification

- Page tests: hero H1 and links, support cards and mailto hrefs, quick links, anchor focus and smooth/auto scroll behavior, empty submit errors and focus, invalid email and short message errors, valid submit calls `openMailto` with the expected encoded mailto URL and shows fallback link, editing clears draft status.
- Existing `PublicPages.test.jsx` heading assertion still passes.
- Full frontend tests and production build.
- Targeted ESLint clean.
- Playwright visual and axe checks at desktop 1440, mobile 390 and 320, light and dark, reduced motion: zero violations, no horizontal overflow, functional form validation and draft panel, focus ring visibility, no console errors from the page.
