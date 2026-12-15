import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken, getToken } from '../../features/auth/tokenStore'
import Register from './Register'
import RegisterProvider from './RegisterProvider'

// Seam: customer registration's public contract (flow 1): the shared account
// fields on a single page, inline errors with first-invalid-field focus on
// failed submit (no summary box), 409 branching (PHONE_TAKEN on the phone,
// EMAIL_TAKEN on the email) with sign-in recovery, 422 mapped
// field-by-field, the 429 cooldown, and the never-logs-in rule
// (201 -> verification, not a session — grill Q5).
//
// Single-page restructure (v7/v8 auth): Role (segmented control) → Name →
// Contact → Password (+ consent) all render in one flow with one submit —
// no step state, progress, Back or Continue. These tests fill every field
// on the one render and keep the original assertions
// (ids/autocomplete, messages, payload routing, focus); server errors now
// land inline on the same page instead of jumping steps.

function renderRegister(initialPath = '/auth/register', locationState) {
  const url = new URL(initialPath, 'http://localhost')
  const entry =
    locationState === undefined
      ? initialPath
      : { pathname: url.pathname, search: url.search, state: locationState }
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <Routes>
          <Route path="/auth/register" element={<Register />} />
          <Route
            path="/auth/verify"
            element={<div>Verify Route</div>}
          />
          <Route path="/auth/login" element={<div>Login Route</div>} />
          <Route path="/auth/register/provider" element={<RegisterProvider />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

function fillNameStep(firstName = 'Kofi', lastName = 'Mensah') {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: firstName } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: lastName } })
}

function fillContactStep(email = 'new.customer@example.com', phone = '0551234567') {
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: phone },
  })
}

function fillPasswordStep(password = 'serene-kente-gold-9') {
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: password },
  })
  fireEvent.change(screen.getByLabelText(/Confirm password/), {
    target: { value: password },
  })
  fireEvent.click(screen.getByLabelText(/I accept the Terms of Service/))
}

/** Fill Name → Contact → Password on the single page with valid values. */
function fillValidForm(email = 'new.customer@example.com', phone = '0551234567') {
  fillNameStep()
  fillContactStep(email, phone)
  fillPasswordStep()
}

function submit() {
  fireEvent.submit(
    screen.getByRole('button', { name: /Create account/ }).closest('form'),
  )
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => setMockSession(false))
afterEach(() => {
  clearToken()
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('Register (customer)', () => {
  it('renders the single-page account form with autocomplete wired and links intact', () => {
    renderRegister()

    // One flow: the segmented intent is pressed on Customer and every
    // account field renders immediately — no progress, Back or Continue.
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(screen.queryByTestId('auth-step-progress')).not.toBeInTheDocument()
    expect(screen.queryByText(/Step \d+ of \d+/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    // The old footer "Register as a provider" link is replaced by the
    // segmented control (which navigates to the sibling register route).
    expect(screen.queryByRole('link', { name: 'Register as a provider' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )

    // Name, Contact and Password (+ consent) all present in one render.
    expect(screen.getByLabelText(/First name/)).toHaveAttribute(
      'autocomplete',
      'given-name',
    )
    expect(screen.getByLabelText(/Last name/)).toHaveAttribute(
      'autocomplete',
      'family-name',
    )
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'autocomplete',
      'email',
    )
    expect(screen.getByLabelText(/Phone number/)).toHaveAttribute(
      'autocomplete',
      'tel',
    )
    expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute(
      'autocomplete',
      'new-password',
    )
    expect(screen.getByLabelText(/Confirm password/)).toHaveAttribute(
      'autocomplete',
      'new-password',
    )
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute(
      'href',
      '/terms',
    )
    expect(
      screen.getByRole('button', { name: 'Create account' }),
    ).toBeInTheDocument()
  })

  it('preselects the segmented intent from router state', () => {
    // Arriving from the Sign-in tab with a carried intent preselects the
    // segmented control (route default is Customer).
    renderRegister('/auth/register', { intent: 'provider' })

    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    // The unified tabs sit on Create account on this route.
    expect(screen.getByRole('tab', { name: 'Create account' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('segmented Provider choice navigates to the provider register preserving typed fields', async () => {
    renderRegister()

    fillNameStep('Ama', 'Boateng')
    fireEvent.click(screen.getByRole('button', { name: 'Provider' }))

    expect(
      await screen.findByRole('heading', { name: 'Offer your craft' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    // Provider step 1 (Account) renders the carried name fields directly.
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ama')
    expect(screen.getByLabelText(/Last name/)).toHaveValue('Boateng')
  })

  it('shows the live password checklist while typing', () => {
    renderRegister()

    expect(screen.queryByText(/Use 8 to 64 characters/)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: 'short' },
    })
    expect(screen.getByText(/Use 8 to 64 characters/)).toBeInTheDocument()
    expect(screen.getByText(/Avoid common or guessed passwords/)).toBeInTheDocument()
  })

  it('validates the whole form on submit and focuses the first invalid field (no summary)', async () => {
    renderRegister()

    submit()

    // Inline errors are the only display — no summary box, no step jumps:
    // every field's error shows on this one page at once.
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(document.querySelector('.hg-error-summary')).toBeNull()
    expect(screen.getByText('Enter your first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your last name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(
      screen.getByText('Enter a valid Ghana phone number, e.g. 024 123 4567.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Choose a password.')).toBeInTheDocument()
    expect(screen.getByText('Both passwords must match.')).toBeInTheDocument()
    expect(screen.getByText('Accept the terms to continue.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText(/First name/)),
    )
  })

  it('creates the account and routes to verification — never logs in (grill Q5)', async () => {
    renderRegister()

    fillValidForm()
    submit()

    expect(await screen.findByText('Verify Route')).toBeInTheDocument()
    // Register never stores a token (ADR-011 memory-only + grill Q5).
    expect(getToken()).toBeNull()
  })

  it('shows the email-taken error with the sign-in recovery on 409 EMAIL_TAKEN', async () => {
    renderRegister()

    fillValidForm('demo@handygrid.test')
    submit()

    // Inline on the email field (plus the taken hint under it) — no
    // summary box and no step jump: the password fields stay on the page.
    expect(
      await screen.findByText('This email already has an account.'),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('auth-step-progress')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Password', { exact: true })).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText(/Phone number/)).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(screen.queryByText('Verify Route')).not.toBeInTheDocument()
  })

  it('shows the phone-taken error (not email) on 409 PHONE_TAKEN', async () => {
    renderRegister()

    // New email, but this phone (0241234567) belongs to the seeded demo
    // account — the mock answers 409 PHONE_TAKEN.
    fillValidForm('brand.new@example.com', '0241234567')
    submit()

    expect(
      await screen.findByText('This phone number already has an account.'),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('auth-step-progress')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Password', { exact: true })).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone number/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText(/Email address/)).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(
      screen.queryByText('This email already has an account.'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(screen.queryByText('Verify Route')).not.toBeInTheDocument()
  })

  it('maps 422 field errors inline (no summary) and focuses the first invalid field', async () => {
    server.use(
      http.post('/api/v1/auth/register', async () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            errors: [
              { field: 'phone', message: 'Enter a valid Ghana phone number.' },
              { field: 'consent', message: 'Accept the terms to continue.' },
            ],
          },
          { status: 422 },
        ),
      ),
    )
    renderRegister()

    fillValidForm()
    submit()

    // Both server errors show inline on the one page (no step jump, no
    // summary) and the first listed field — phone — takes focus.
    expect(
      await screen.findByText('Enter a valid Ghana phone number.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone number/)).toBeInTheDocument()
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(
      screen.getByText('Accept the terms to continue.'),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText(/Phone number/)),
    )
  })

  it('arms the countdown and disables the form on 429', async () => {
    server.use(
      http.post('/api/v1/auth/register', () =>
        HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        ),
      ),
    )
    renderRegister()

    fillValidForm()
    submit()

    const countdown = await screen.findByText(/Too many attempts/)
    expect(countdown).toHaveTextContent('30 seconds')
    expect(screen.getByRole('button', { name: /Create account/ })).toBeDisabled()
    // The single page has no Back affordance; the lock covers every field.
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()
    expect(screen.getByLabelText(/First name/)).toBeDisabled()
    expect(screen.getByLabelText('Password', { exact: true })).toBeDisabled()
  })
})
