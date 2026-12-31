# How It Works v7 Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved v7 public design to `/how-it-works` with a premium, mobile-first, accessible customer journey covering booking steps, escrow, provider verification, FAQ, and closing CTA.

**Architecture:** Keep the page static and dependency-free. Extract two focused components (`FaqAccordion`, `JourneyPath`) under `components/how-it-works/`, compose the rest of the content in `HowItWorksPage.jsx`, and add one page-scoped stylesheet imported by `styles/index.scss`. Reuse existing `Reveal`, `useMotion`, `CheckIcon`, `LucideIcons`, `usePageMeta`, and the v7 public chrome and tokens.

**Tech Stack:** React 19, React Router 8, Vite 8, Vitest 5, Testing Library, user-event, plain SCSS, Playwright and axe-core for verification.

**Spec:** `docs/superpowers/specs/2026-12-31-how-it-works-v7-design.md`

## Global Constraints

- Preserve the page H1 text exactly: `How HANDY GRID Works in Takoradi`.
- Extend the existing v7 visual language. Light mode is blue and white; dark mode is blue on near-black via shared `--hg-` tokens.
- Use a page-scoped `hiw-` class namespace. Do not redesign landing, browse, service detail, auth, or public chrome.
- Mobile-first, responsive from 320px up, no horizontal overflow, touch targets at least 44px.
- Motion is transform and opacity based, purposeful, and disabled under `prefers-reduced-motion`. No new dependencies.
- Use plain copy without em or en dashes. No invented statistics, reviews, or unapproved platform claims.
- No backend or API changes. Keep existing approved content claims unless restated in the spec.
- Write the failing test first for every behavior change.

## Review Focus

- FAQ trigger clicked twice, or a second item opened: the previously open panel closes and every trigger's `aria-expanded` matches its panel visibility.
- Reduced-motion users and short mobile viewports: journey progress is not stuck at zero, every step card remains readable, and the sticky intro does not cover content.
- Dark mode anchor links inside the page and CTA panels: the legacy global dark link rule must not turn button labels into low-contrast sky text on light or dark panels.
- Anchor links such as `How escrow works` to `#escrow`: the target section lands below the sticky header, with focus and heading order still intact.
- Long FAQ questions and answers on 320px screens: text wraps without widening the page, and triggers keep a 44px target.

---

### Task 1: Accessible FAQ accordion

**Files:**
- Create: `frontend/src/components/how-it-works/FaqAccordion.jsx`
- Test: `frontend/src/components/how-it-works/FaqAccordion.test.jsx`

**Interfaces:**
- Consumes: `useId`, `useState` from React; `ChevronDown` from `../common/LucideIcons.jsx`.
- Produces: default export `FaqAccordion({ items, defaultOpenIndex = 0 })` where `items` is `Array<{ id: string, question: string, answer: string }>`. Renders `.hiw-faq`, `.hiw-faq__item`, `.hiw-faq__heading`, `.hiw-faq__trigger`, `.hiw-faq__icon`, and `.hiw-faq__panel`; native buttons carry `aria-expanded` and `aria-controls`; panels carry `role="region"`, `aria-labelledby`, and `hidden` when closed.

- [ ] **Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import FaqAccordion from './FaqAccordion'

const ITEMS = [
  { id: 'one', question: 'How are professionals verified?', answer: 'Identity and credentials are checked.' },
  { id: 'two', question: 'How does escrow work?', answer: 'Payment is held until approval.' },
  { id: 'three', question: 'Which areas are covered?', answer: 'Takoradi, Sekondi and nearby towns.' },
]

describe('FaqAccordion', () => {
  it('renders all questions, opens the first answer, and hides the rest', () => {
    render(<FaqAccordion items={ITEMS} />)

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: ITEMS[0].question })).toHaveTextContent(ITEMS[0].answer)
    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: ITEMS[1].question })).not.toBeInTheDocument()
  })

  it('opens another answer and closes the previous one', async () => {
    const user = userEvent.setup()
    render(<FaqAccordion items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[1].question }))

    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: ITEMS[1].question })).toHaveTextContent(ITEMS[1].answer)
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('closes the open answer when its trigger is clicked again', async () => {
    const user = userEvent.setup()
    render(<FaqAccordion items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[0].question }))

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('links each trigger to its own panel id', () => {
    render(<FaqAccordion items={ITEMS} />)

    const trigger = screen.getByRole('button', { name: ITEMS[0].question })
    expect(screen.getByRole('region', { name: ITEMS[0].question })).toHaveAttribute(
      'id',
      trigger.getAttribute('aria-controls'),
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run from `frontend`: `npx.cmd vitest run src/components/how-it-works/FaqAccordion.test.jsx`
Expected: FAIL because `./FaqAccordion` does not exist.

- [ ] **Step 3: Implement `FaqAccordion`**

Use local `openIndex` state initialized to `defaultOpenIndex` (number or null). Clicking the open trigger sets `null`; clicking another sets that index. Build unique trigger and panel ids with `useId()` plus item index. Use a native `<button type="button">` inside an `<h3>`, `ChevronDown` with `aria-hidden="true"`, and `<p>{item.answer}</p>` inside a `role="region"` panel. Add `is-open` on the open item wrapper.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx.cmd vitest run src/components/how-it-works/FaqAccordion.test.jsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/how-it-works/FaqAccordion.jsx frontend/src/components/how-it-works/FaqAccordion.test.jsx
git commit -m "feat(how-it-works): add accessible FAQ accordion component"
```

---

### Task 2: Scroll-linked customer journey section

**Files:**
- Create: `frontend/src/components/how-it-works/JourneyPath.jsx`
- Test: `frontend/src/components/how-it-works/JourneyPath.test.jsx`

**Interfaces:**
- Consumes: `useRef` from React; icons `CalendarCheck`, `MessageSquareText`, `Search`, `UserCheck` from `../common/LucideIcons.jsx`; `CheckIcon` from `../landing/CheckIcon.jsx`; `useReducedMotion`, `useScrollProgress` from `../../hooks/useMotion`; `Reveal` from `../landing/Reveal.jsx`.
- Produces: default export `JourneyPath()` and named `JOURNEY_STEPS` (4 entries with `{ number, title, description, meta, Icon }`). Renders `<section id="hiw-journey" className="hiw-section hiw-journey" aria-labelledby="hiw-journey-title">` with `.hiw-journey__grid`, `.hiw-journey__intro`, `.hiw-journey__progress`, `<ol className="hiw-path">`, `.hiw-path__rail`, `.hiw-step`, `.hiw-step__node`, `.hiw-step__card`, and `.hiw-step__meta`.

Exact step content:

| number | title | description | meta | Icon |
| --- | --- | --- | --- | --- |
| `01` | `Find a service` | `Search by trade and locality, compare instant booking with booking requests, and see clear prices before you choose.` | `Search by trade and area` | `Search` |
| `02` | `Choose a professional` | `Review real provider profiles, service checklists, credentials, and verified reviews from completed jobs.` | `Real profiles and reviews` | `UserCheck` |
| `03` | `Book and pay into escrow` | `Pick a date that suits you and pay through MTN MoMo, Telecel Cash, or card. Your payment is held securely until the work is approved.` | `Mobile Money or card` | `CalendarCheck` |
| `04` | `Chat, track, and approve` | `Message your provider in-app, follow the job, and confirm completion so the funds are released. If something goes wrong, support is there to help.` | `Live tracking and support` | `MessageSquareText` |

Section intro: eyebrow `The customer journey`, H2 `From search to sign-off in four clear steps`, lede `Each step is designed to keep you informed, in control, and protected.`

- [ ] **Step 1: Write the failing test**

`JourneyPath.test.jsx` must pin:
- The section is a named region `From search to sign-off in four clear steps` and renders four `listitem` entries with H3 headings in order: `Find a service`, `Choose a professional`, `Book and pay into escrow`, `Chat, track, and approve`.
- Each step's meta text is present (`Search by trade and area`, `Real profiles and reviews`, `Mobile Money or card`, `Live tracking and support`).
- With `window.matchMedia` mocked to return `{ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }`, all four `li` entries have class `is-done` and the progress label reads `4 of 4`. Restore `window.matchMedia` after each test.

- [ ] **Step 2: Run test to verify it fails**

Run from `frontend`: `npx.cmd vitest run src/components/how-it-works/JourneyPath.test.jsx`
Expected: FAIL because `./JourneyPath` does not exist.

- [ ] **Step 3: Implement `JourneyPath`**

Follow the scroll-progress pattern in `frontend/src/components/landing/StepsPath.jsx`: `useRef`, `useReducedMotion`, `useScrollProgress(ref, { disabled: reduced })`, compute `p = reduced ? 1 : clamp((progress - 0.08) / 0.72)`, `done = Math.min(JOURNEY_STEPS.length, Math.floor(p * (JOURNEY_STEPS.length + 0.999)))`, `active = Math.min(JOURNEY_STEPS.length - 1, done)`. Set `--hiw-p` on the section and ordered list. Step state is `i < done ? 'is-done' : i === active ? 'is-active' : ''`. Render `<Reveal delay={i * 90}>` around each card. Progress text is `{done} of {JOURNEY_STEPS.length}` inside an `aria-hidden="true"` progress wrapper.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx.cmd vitest run src/components/how-it-works/JourneyPath.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/how-it-works/JourneyPath.jsx frontend/src/components/how-it-works/JourneyPath.test.jsx
git commit -m "feat(how-it-works): add scroll-linked customer journey section"
```

---

### Task 3: Page composition, escrow, trust, FAQ, and CTA

**Files:**
- Modify: `frontend/src/pages/public/HowItWorksPage.jsx`
- Test: `frontend/src/pages/public/HowItWorksPage.test.jsx`
- Keep unchanged but rerun: `frontend/src/pages/public/PublicPages.test.jsx`

**Interfaces:**
- Consumes: `Link` from `react-router`; `usePageMeta`; icons `ArrowRight`, `BadgeCheck`, `CalendarCheck`, `CheckCircle2`, `ClipboardList`, `Lock`, `MapPin`, `MessageSquareText`, `ShieldCheck`, `Star`, `UserCheck` from `../../components/common/LucideIcons.jsx`; `Reveal`; `FaqAccordion` with `{ items, defaultOpenIndex }`; `JourneyPath`.
- Produces: `HowItWorksPage` rendering `<main id="main" className="hiw-page">` with hero, `<JourneyPath />`, `#escrow`, `#trust`, `#faq`, and closing CTA.

Exact page content:

- Hero: eyebrow `Booking and escrow guide`; H1 `How HANDY GRID Works in Takoradi`; lede `From finding the right trade to approving the finished job, here is how booking works on HANDY GRID. Payments stay protected until you are happy with the work.`; primary link `Find a service` to `/services`; ghost anchor `How escrow works` to `#escrow`; trust chips `Escrow-protected payments`, `Verified local providers`, `In-app chat and tracking`; decorative CSS art marked `aria-hidden="true"`.
- Escrow section `id="escrow"` aria-labelledby `hiw-escrow-title`: eyebrow `Protected Booking Guarantee`; H2 `Your money moves only when you approve the work`; lede `Every booking confirmed on HANDY GRID is backed by escrow protection. Here is how your payment moves from booking to sign-off.`; four flow stages: `You book` / `Choose a service, date, and provider.`, `Funds held` / `Your payment is held securely in escrow.`, `You approve` / `Confirm the job meets the service checklist.`, `Provider paid` / `Escrow releases payment after your approval.`; payment methods `MTN MoMo`, `Telecel Cash`, `Debit or credit card`; guarantee points `Unique dispatch reference for every booking`, `Arrival window updates and booking tracking`, `30-day workmanship follow-up support`.
- Trust section `id="trust"` aria-labelledby `hiw-trust-title`: eyebrow `Verified local professionals`; H2 `Every provider is checked before they can be booked`; lede `We vet applicants before they appear on the marketplace, then keep quality visible through real reviews.`; four cards: `Identity check` / `Every applicant completes Ghana Card identity verification.`, `Trade credentials` / `Trade and professional credentials are reviewed before approval.`, `Local references` / `Our Takoradi vetting team screens local references before listing.`, `Real customer reviews` / `Ratings and reviews come from completed jobs, so you can compare real experiences.`; note `If a provider cancels or a job is disputed, your escrow is returned.`
- FAQ section `id="faq"` aria-labelledby `hiw-faq-title`: eyebrow `Questions, answered`; H2 `Frequently asked questions`; lede `Short answers to the things customers ask before booking.`; pass five items to `FaqAccordion` with `defaultOpenIndex={0}`:
  - `verification`: `How are professionals verified in Takoradi?` / `Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.`
  - `escrow`: `How does Mobile Money escrow work?` / `When you book via MTN MoMo, Telecel Cash, or card, payment is safeguarded until the specialist completes your requested service checklist.`
  - `areas`: `Which areas around Takoradi are covered?` / `We serve Beach Road, Chapel Hill, Windy Ridge, Anaji, Airport Ridge, Fijai, Effiakuma, Kwesimintsim, Market Circle, Kojokrom, Sekondi, and Tarkwa.`
  - `booking-types`: `Can I book instantly or request a time?` / `Yes. Some services support instant booking for eligible time slots, while others send a booking request that the provider confirms before the appointment is locked in.`
  - `after-booking`: `How do I stay in touch after booking?` / `You can message your provider in the app, receive booking and arrival updates, and follow the job through to completion before approving payment.`
- CTA section aria-labelledby `hiw-cta-title`: eyebrow `Ready when you are`; H2 `Find the right local professional for your next job.`; copy `Compare services, check real reviews, and book with escrow protection from start to finish.`; links `Browse services` to `/services` and `Create an account` to `/auth/register`.

- [ ] **Step 1: Write the failing page test**

`HowItWorksPage.test.jsx` renders the page inside `<MemoryRouter>` and pins:
- One H1 with exact text `How HANDY GRID Works in Takoradi`; hero links `Find a service` (`/services`) and `How escrow works` (`#escrow`); all three trust chips.
- Journey heading and all four step headings are present (delegated to `JourneyPath`).
- Escrow, trust, and FAQ section headings; all four escrow stages; all three payment methods; all three guarantee points; all four trust cards; the cancellation/dispute escrow note; section ids `escrow`, `trust`, `faq`.
- Five FAQ trigger buttons; first `aria-expanded="true"`; clicking the second opens its answer (`Payment is safeguarded...`) and closes the first; clicking the second again closes it.
- Final CTA links `Browse services` (`/services`) and `Create an account` (`/auth/register`).

- [ ] **Step 2: Run tests to verify they fail**

Run from `frontend`: `npx.cmd vitest run src/pages/public/HowItWorksPage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: new page test fails because old markup lacks the v7 content; existing PublicPages test continues to pass its old heading assertion until the rewrite.

- [ ] **Step 3: Implement the redesigned page composition**

Replace the Bootstrap hero and legacy `HowItWorksSection` with the sections above. Use `<section className="hiw-section ...">` wrappers, each with an internal `.ln-wrap`, Reuse `.ln-eyebrow`, `.hiw-section-title`, `.hiw-section-lede`, `.hiw-hero`, `.hiw-hero__copy`, `.hiw-hero__title`, `.hiw-hero__lede`, `.hiw-hero__actions`, `.hiw-hero__art`, `.hiw-trust-chips`, `.hiw-escrow`, `.hiw-escrow__panel`, `.hiw-escrow__flow`, `.hiw-pay-methods`, `.hiw-guarantees`, `.hiw-trust`, `.hiw-trust__grid`, `.hiw-trust__card`, `.hiw-trust__note`, `.hiw-faq`, `.hiw-cta`, `.hiw-cta__title`, `.hiw-cta__actions`, plus the component classes from Tasks 1 and 2. Add `scroll-margin-top: 5.5rem` via styles later. Wrap major blocks in `Reveal` where it does not duplicate component reveals.

- [ ] **Step 4: Run focused tests to verify they pass**

Run: `npx.cmd vitest run src/components/how-it-works/FaqAccordion.test.jsx src/components/how-it-works/JourneyPath.test.jsx src/pages/public/HowItWorksPage.test.jsx src/pages/public/PublicPages.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/public/HowItWorksPage.jsx frontend/src/pages/public/HowItWorksPage.test.jsx
git commit -m "feat(how-it-works): redesign page content for the customer journey"
```

---

### Task 4: v7 styles, responsive motion, and full verification

**Files:**
- Create: `frontend/src/styles/how-it-works.scss`
- Modify: `frontend/src/styles/index.scss`
- Visual verification only; no snapshot files committed.

**Interfaces:**
- Consumes: shared tokens and utilities from `tokens.scss`, `landing.scss`, existing motion hooks; class names listed in Tasks 1 to 3.
- Produces: complete light and dark styling for the `hiw-` namespace with responsive layout and reduced-motion behavior.

- [ ] **Step 1: Add the page stylesheet and import**

Create `how-it-works.scss` after `service-detail.scss` in `styles/index.scss` and update the comment block. Implement:
- `.hg-route-enter:has(> .hiw-page) { max-width: none; padding: 0 !important; }` so the page owns its spacing and rhythm.
- `.hiw-page` with `overflow-x: clip`, color `var(--hg-fg)`, and `--hiw-section-y: clamp(3.5rem, 8vw, 6.5rem)`.
- Full-bleed hero with radial sky/navy ambient background, `.ln-wrap` inner grid (copy plus CSS art), Fraunces display title clamp `2.4rem` to `4.4rem`, lede, pill/ghost actions, trust chips; hide decorative art below 860px.
- Section heading/lede typography and `.hiw-section` spacing; anchor targets `#hiw-journey`, `#escrow`, `#trust`, `#faq` get `scroll-margin-top: 5.5rem`.
- Journey layout: desktop grid `minmax(0, 0.9fr) minmax(0, 1.1fr)` with sticky intro at `top: 6rem`; vertical path rail with `scaleY(var(--hiw-p, 0))` gradient fill; active/done node and card states; mobile single column with static intro and comfortable padding.
- Escrow panel: dark navy gradient in light mode and near-black blue in dark mode, four-stage flow grid that becomes two columns then one on small screens, payment chips, and guarantee list.
- Trust grid: responsive auto-fit cards, icon badges, and a highlighted escrow-return note.
- FAQ: card list, full-width trigger buttons with min-height 44px, hover/focus states, chevron rotation on `.is-open`, panel padding and open fade/rise animation gated behind `prefers-reduced-motion: no-preference`.
- CTA: dark gradient panel, light primary button, ghost white secondary button using a local `--ln-btn-fg: #eaf1ff` on `.hiw-cta .ln-btn--ghost`.
- Dark refinements for hero, escrow, cards, CTA, plus specificity-safe overrides: `[data-bs-theme='dark'] .hiw-page a.ln-btn:not(.btn) { color: var(--ln-btn-fg); }` and any plain page links styled explicitly.
- Reduced motion block disabling animations, smooth scroll, rail/transform transitions, and card hover transforms.
- Mobile breakpoints at 920px and 600px; ensure long headings, FAQ questions, and answers wrap with `overflow-wrap: anywhere` and no horizontal overflow.

- [ ] **Step 2: Run focused tests, full frontend tests, build, and targeted lint**

Run from `frontend`:
- `npx.cmd vitest run src/components/how-it-works src/pages/public/HowItWorksPage.test.jsx src/pages/public/PublicPages.test.jsx` -> PASS.
- `npm.cmd test` -> all files pass.
- `npm.cmd run build` -> succeeds.
- `npx.cmd eslint src/components/how-it-works src/pages/public/HowItWorksPage.jsx src/pages/public/HowItWorksPage.test.jsx` -> clean.

- [ ] **Step 3: Visual, reduced-motion, and axe verification**

Start or reuse local Vite and backend. Check `/how-it-works` at desktop 1440px and mobile 390px (and 320px width check) in light and dark mode using Playwright and axe:
- zero axe WCAG 2.2 AA and best-practice violations;
- no document horizontal overflow;
- hero, journey scroll progress, escrow flow, trust cards, FAQ open/close animation, and CTA all visible and contrast-safe;
- clicking `How escrow works` lands the escrow heading below the sticky header;
- with `prefers-reduced-motion: reduce`, step progress shows `4 of 4` and content is visible without motion;
- no console or page errors from this page.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles/how-it-works.scss frontend/src/styles/index.scss
git commit -m "feat(how-it-works): style customer journey page in v7"
```
