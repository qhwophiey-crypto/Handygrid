import { useState } from 'react'
import { brand } from '../../app/brand'
import BrandMark from '../../components/BrandMark'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import PasswordField from '../../components/forms/PasswordField'
import SubmitButton from '../../components/forms/SubmitButton'
import SessionSplash from '../../features/auth/SessionSplash'
import { useTheme } from '../../hooks/useTheme'

const SWATCHES = [
  ['Primary', '--hg-primary'],
  ['Primary hover', '--hg-primary-hover'],
  ['Primary tint + text', '--hg-primary-tint'],
  ['Accent (kente gold)', '--hg-accent-text'],
  ['Background', '--hg-bg'],
  ['Background muted', '--hg-bg-muted'],
  ['Foreground', '--hg-fg'],
  ['Foreground muted', '--hg-fg-muted'],
  ['Success', '--hg-success'],
  ['Danger', '--hg-danger'],
  ['Warning', '--hg-warning'],
  ['Info', '--hg-info'],
]

const TYPE_SPECIMENS = [
  ['Display / Fraunces', 'var(--hg-text-3xl)', 'var(--hg-font-display)', 'Trusted hands, near you'],
  ['Heading / Fraunces', 'var(--hg-text-xl)', 'var(--hg-font-display)', 'The grid of local craftspeople'],
  ['Body / Inter', 'var(--hg-text-md)', 'var(--hg-font-text)', 'Discover. Connect. Get things done.'],
  ['Caption / Inter', 'var(--hg-text-sm)', 'var(--hg-font-text)', 'GHS 250.00 · Accra · today at 14:30'],
]

/**
 * Foundation showcase (ADR-008): the review surface for the shared contract —
 * palette, type, buttons, form primitives, feedback — in the current theme.
 * An internal spec sheet, not a product screen.
 */
export default function Foundation() {
  const { theme } = useTheme()
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoResult, setDemoResult] = useState(null)
  const [example, setExample] = useState({
    email: '',
    phone: '',
    password: '',
  })

  function handleSubmit(event) {
    event.preventDefault()
    setDemoLoading(true)
    setDemoResult(null)
    // Simulated async submit so the loading state is real in review.
    window.setTimeout(() => {
      setDemoLoading(false)
      setDemoResult('Saved to the grid. (Demo — no data was sent.)')
    }, 1200)
  }

  return (
    <main id="main" tabIndex={-1}>
    <article>
      <header className="mb-5 hg-rise" style={{ maxWidth: '70ch' }}>
        <h1
          className="mb-3"
          style={{
            fontFamily: 'var(--hg-font-display)',
            fontSize: 'var(--hg-text-3xl)',
            letterSpacing: 'var(--hg-tracking-tight)',
          }}
        >
          The foundation
        </h1>
        <p className="mb-2" style={{ color: 'var(--hg-fg-muted)', fontSize: 'var(--hg-text-lg)' }}>
          The shared contract for every HANDY GRID screen: {brand.name}&apos;s tokens,
          type, and the base form primitives — currently in{' '}
          <strong>{theme} theme</strong> (toggle in the header).
        </p>
        <p style={{ color: 'var(--hg-fg-muted)' }}>
          This is the internal review surface for PR #0 (ADR-008). Product screens
          arrive with the auth slices: login in PR #3, registration in PR #4.
        </p>
      </header>

      <section aria-labelledby="foundation-colour" className="mb-5">
        <h2
          id="foundation-colour"
          className="mb-3"
          style={{ fontFamily: 'var(--hg-font-display)', fontSize: 'var(--hg-text-xl)' }}
        >
          Colour — semantic tokens
        </h2>
        <div className="row g-3">
          {SWATCHES.map(([name, token]) => (
            <div key={token} className="col-6 col-md-3">
              <div
                className="rounded-3 border p-3 h-100"
                style={{ background: 'var(--hg-surface)' }}
              >
                <span
                  className="d-inline-block rounded-2 mb-2"
                  style={{ background: `var(${token})`, width: '100%', height: '2.5rem' }}
                  aria-hidden="true"
                />
                <span className="d-block fw-medium">{name}</span>
                <code className="hg-numeric" style={{ color: 'var(--hg-fg-muted)', fontSize: 'var(--hg-text-sm)' }}>
                  {token}
                </code>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
          All pairs verified WCAG AA in both themes (26 checks, evidence in the PR
          description).
        </p>
      </section>

      <section aria-labelledby="foundation-type" className="mb-5">
        <h2
          id="foundation-type"
          className="mb-3"
          style={{ fontFamily: 'var(--hg-font-display)', fontSize: 'var(--hg-text-xl)' }}
        >
          Type — Fraunces and Inter
        </h2>
        <div className="d-flex flex-column gap-3">
          {TYPE_SPECIMENS.map(([name, size, family, text]) => (
            <div key={name} className="border-bottom pb-3">
              <div
                className="mb-1"
                style={{ color: 'var(--hg-fg-muted)', fontSize: 'var(--hg-text-sm)' }}
              >
                {name} · {size}
              </div>
              <div style={{ fontFamily: family, fontSize: size, letterSpacing: 'var(--hg-tracking-tight)' }}>
                {text}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="foundation-buttons" className="mb-5">
        <h2
          id="foundation-buttons"
          className="mb-3"
          style={{ fontFamily: 'var(--hg-font-display)', fontSize: 'var(--hg-text-xl)' }}
        >
          Buttons and states
        </h2>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <button type="button" className="btn btn-primary">Primary</button>
          <button type="button" className="btn btn-outline-primary">Outline</button>
          <button type="button" className="btn btn-secondary">Secondary</button>
          <button type="button" className="btn btn-primary" disabled>
            Disabled
          </button>
          <button type="button" className="btn btn-primary" aria-busy="true">
            <span className="spinner-border spinner-border-sm hg-spinner" aria-hidden="true" />
            Loading
          </button>
          <BrandMark size={44} />
        </div>
        <p className="mt-3 mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
          Touch targets are at least 44 px tall; focus rings are kente gold.
        </p>
      </section>

      <section aria-labelledby="foundation-forms" className="mb-5">
        <h2
          id="foundation-forms"
          className="mb-3"
          style={{ fontFamily: 'var(--hg-font-display)', fontSize: 'var(--hg-text-xl)' }}
        >
          Form primitives
        </h2>
        <div className="row g-4">
          <div className="col-12 col-lg-6">
            <form className="d-flex flex-column gap-3" onSubmit={handleSubmit} noValidate>
              <FloatingLabelField
                label="Email address"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={example.email}
                onChange={(e) => setExample({ ...example, email: e.target.value })}
                hint="We never share your email."
              />
              <FloatingLabelField
                label="Phone (Ghana)"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={example.phone}
                onChange={(e) => setExample({ ...example, phone: e.target.value })}
                hint="024 123 4567 becomes +233 24 123 4567."
              />
              <PasswordField
                label="Password"
                autoComplete="new-password"
                showCapsLockHint
                value={example.password}
                onChange={(e) => setExample({ ...example, password: e.target.value })}
              />
              <div>
                <SubmitButton loading={demoLoading}>Create my account</SubmitButton>
              </div>
              {demoResult ? (
                <div role="status" className="alert alert-success mb-0">
                  {demoResult}
                </div>
              ) : null}
            </form>
          </div>
          <div className="col-12 col-lg-6">
            <FloatingLabelField
              label="Email address"
              type="email"
              autoComplete="email"
              defaultValue="kofi@example.com"
              error="That email already has an account. Try signing in instead."
            />
            <div className="mt-4 d-flex flex-column gap-3">
              <div className="alert alert-success mb-0" role="status">
                Success: your account is ready.
              </div>
              <div className="alert alert-warning mb-0" role="status">
                Warning: your session will expire soon.
              </div>
              <div className="alert alert-danger mb-0" role="alert">
                Error: we could not reach the server. Try again.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="foundation-session" className="mb-5">
        <h2
          id="foundation-session"
          className="mb-3"
          style={{ fontFamily: 'var(--hg-font-display)', fontSize: 'var(--hg-text-xl)' }}
        >
          Session states (PR #2)
        </h2>
        <p className="mb-3" style={{ color: 'var(--hg-fg-muted)', maxWidth: '70ch' }}>
          While the boot refresh and <code>GET /users/me</code> settle, guards render
          the session splash — never a flash of a login form or protected content.
          Below is the live splash inside a bordered panel.
        </p>
        <div className="border rounded-3" style={{ minHeight: '16rem' }}>
          <SessionSplash inline />
        </div>
        <p className="mt-3 mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
          Mock credentials (dev only): <code>demo@handygrid.test</code> /
          <code> Password123!</code> — the login screen arrives with PR #3.
        </p>
      </section>
    </article>
    </main>
  )
}
