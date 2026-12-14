import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken, getToken } from '../../features/auth/tokenStore'
import Register from './Register'

// Seam: customer registration's public contract (flow 1): the shared account
// step, the error summary that takes focus on failed submit, 409 with its
// sign-in recovery, 422 mapped field-by-field, the 429 cooldown, and the
// never-logs-in rule (201 -> verification, not a session — grill Q5).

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
          <Route path="/auth/register/provider" element={<div>Provider Register</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

function fillValidForm(email = 'new.customer@example.com') {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Kofi' } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Mensah' } })
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: '0241234567' },
  })
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.change(screen.getByLabelText(/Confirm password/), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.click(screen.getByLabelText(/I accept the Terms of Service/))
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
  it('renders the account step with autocomplete wired and links intact', () => {
    renderRegister()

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
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(
      screen.getByRole('link', { name: 'Register as a provider' }),
    ).toHaveAttribute('href', '/auth/register/provider')
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute(
      'href',
      '/terms',
    )
  })

  it('shows the live password checklist while typing', () => {
    renderRegister()

    expect(screen.queryByText(/Use 8–64 characters/)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: 'short' },
    })
    expect(screen.getByText(/Use 8–64 characters/)).toBeInTheDocument()
    expect(screen.getByText(/Avoid common or guessed passwords/)).toBeInTheDocument()
  })

  it('focuses the error summary and lists every fix on an empty submit', async () => {
    renderRegister()

    submit()

    // The summary (role=alert) coexists with inline field errors (also
    // role=alert) — target the summary by its title, then its container.
    const summary = screen
      .getByText('Fix these to continue')
      .closest('.hg-error-summary')
    expect(summary).not.toBeNull()
    expect(screen.getAllByText('Enter your first name.').length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByText('Enter a valid Ghana phone number, e.g. 024 123 4567.')
        .length,
    ).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Accept the terms to continue.').length).toBeGreaterThanOrEqual(1)
    await waitFor(() => expect(document.activeElement).toBe(summary))
  })

  it('summary entries move focus to their field', () => {
    renderRegister()

    submit()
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

    const matches = await screen.findAllByText('Enter a valid Ghana phone number.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(
      screen.getAllByText('Accept the terms to continue.').length,
    ).toBeGreaterThanOrEqual(2)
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
    expect(screen.getByLabelText(/First name/)).toBeDisabled()
  })
})
