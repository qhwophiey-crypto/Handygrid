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
// step, the error summary that takes focus on failed submit, 409 with its
// sign-in recovery, 422 mapped field-by-field, the 429 cooldown, and the
// never-logs-in rule (201 -> verification, not a session — grill Q5).
//
// v5 stepped wizard (intentional behaviour change): the account fields now
// render one step at a time (Role → Name → Contact → Password), Continue
// validates only the current step, and the final submit revalidates all and
// jumps to the first invalid step. These tests drive the steps with
// Continue clicks and keep the original assertions (ids/autocomplete,
// messages, payload routing, focus) on whichever step now owns the field.

function renderRegister(initialPath = '/auth/register') {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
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

/** Submit the wizard's Continue button (advances one step when valid). */
function advance() {
  fireEvent.submit(
    screen.getByRole('button', { name: /Continue/ }).closest('form'),
  )
}

function fillNameStep(firstName = 'Kofi', lastName = 'Mensah') {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: firstName } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: lastName } })
}

function fillContactStep(email = 'new.customer@example.com') {
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: '0241234567' },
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

/** Drive Role → Name → Contact → Password with valid production values. */
function fillValidForm(email = 'new.customer@example.com') {
  advance()
  fillNameStep()
  advance()
  fillContactStep(email)
  advance()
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
  it('renders the stepped account form with autocomplete wired and links intact', () => {
    renderRegister()

    // Step 1 (Role): the segmented intent is pressed on Customer, progress
    // announces the position, and no account fields render yet.
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.queryByLabelText(/First name/)).not.toBeInTheDocument()
    // The old footer "Register as a provider" link is replaced by the
    // segmented control (which navigates to the sibling register route).
    expect(screen.queryByRole('link', { name: 'Register as a provider' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )

    // Step 2 (Name)
    advance()
    expect(screen.getByLabelText(/First name/)).toHaveAttribute(
      'autocomplete',
      'given-name',
    )
    expect(screen.getByLabelText(/Last name/)).toHaveAttribute(
      'autocomplete',
      'family-name',
    )

    // Step 3 (Contact)
    fillNameStep()
    advance()
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'autocomplete',
      'email',
    )
    expect(screen.getByLabelText(/Phone number/)).toHaveAttribute(
      'autocomplete',
      'tel',
    )

    // Step 4 (Password + consent)
    fillContactStep()
    advance()
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument()
    expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute(
      'autocomplete',
      'new-password',
    )
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute(
      'href',
      '/terms',
    )
  })

  it('segmented Provider choice navigates to the provider register preserving typed fields', async () => {
    renderRegister()

    advance()
    fillNameStep('Ama', 'Boateng')
    fireEvent.click(screen.getByRole('button', { name: 'Provider' }))

    expect(
      await screen.findByRole('heading', { name: 'Offer your craft' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    advance()
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ama')
    expect(screen.getByLabelText(/Last name/)).toHaveValue('Boateng')
  })

  it('shows the live password checklist while typing', () => {
    renderRegister()

    advance()
    fillNameStep()
    advance()
    fillContactStep()
    advance()

    expect(screen.queryByText(/Use 8–64 characters/)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: 'short' },
    })
    expect(screen.getByText(/Use 8–64 characters/)).toBeInTheDocument()
    expect(screen.getByText(/Avoid common or guessed passwords/)).toBeInTheDocument()
  })

  it('validates the current step on Continue and focuses the summary', async () => {
    renderRegister()

    advance()
    advance()

    // The summary (role=alert) coexists with inline field errors (also
    // role=alert) — target the summary by its title, then its container.
    // Per-step validation: only the name step's fixes are listed here; the
    // other steps' errors surface when their fields are reached (or on the
    // final revalidating submit).
    const summary = screen
      .getByText('Fix these to continue')
      .closest('.hg-error-summary')
    expect(summary).not.toBeNull()
    expect(screen.getAllByText('Enter your first name.').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Enter your last name.').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByLabelText(/Email address/)).not.toBeInTheDocument()
    await waitFor(() => expect(document.activeElement).toBe(summary))
  })

  it('summary entries move focus to their field', () => {
    renderRegister()

    advance()
    advance()
    fireEvent.click(screen.getByRole('button', { name: 'Enter your last name.' }))

    expect(document.activeElement).toBe(screen.getByLabelText(/Last name/))
  })

  it('creates the account and routes to verification — never logs in (grill Q5)', async () => {
    renderRegister()

    fillValidForm()
    submit()

    expect(await screen.findByText('Verify Route')).toBeInTheDocument()
    // Register never stores a token (ADR-011 memory-only + grill Q5).
    expect(getToken()).toBeNull()
  })

  it('shows the email-taken error with the sign-in recovery on 409', async () => {
    renderRegister()

    fillValidForm('demo@handygrid.test')
    submit()

    const matches = await screen.findAllByText('This email already has an account.')
    // Inline on the field and listed in the summary — assert both surfaces.
    // The wizard jumps back to the contact step that owns the email.
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(screen.queryByText('Verify Route')).not.toBeInTheDocument()
  })

  it('maps 422 field errors inline with the summary', async () => {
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

    // The wizard jumps to the first invalid step (contact): the phone error
    // shows inline + in the summary; the consent error is carried by the
    // summary until the user continues back to the final step.
    const matches = await screen.findAllByText('Enter a valid Ghana phone number.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByLabelText(/Phone number/)).toBeInTheDocument()
    expect(
      screen.getAllByText('Accept the terms to continue.').length,
    ).toBe(1)
    expect(
      screen.getByRole('button', { name: 'Enter a valid Ghana phone number.' }),
    ).toBeInTheDocument()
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
    // The final step's fields are the rendered ones now (name lives on an
    // earlier step); the lock must cover them and the Back affordance.
    expect(screen.getByLabelText('Password', { exact: true })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
  })
})
