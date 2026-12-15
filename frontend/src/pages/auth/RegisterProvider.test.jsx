import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken } from '../../features/auth/tokenStore'
import RegisterProvider from './RegisterProvider'
import Register from './Register'

// Seam: the provider wizard (flow 1: same account step + provider basics
// with its own accent and copy). One submit at the end: account + provider
// basics ride together (B-1 provider extension). Server errors split back
// onto the step that owns each field.
//
// v5 stepped wizard (intentional behaviour change): fields render one step
// at a time — Role → Name → Contact → Your craft → Password — Continue
// validates only the current step, and the final submit revalidates all and
// jumps to the first invalid step. Tests drive the steps with Continue
// clicks; payload keys, messages and server-split assertions are preserved
// on whichever step now owns the field.

let capturedPayload = null

function renderProvider() {
  render(
    <MemoryRouter initialEntries={['/auth/register/provider']}>
      <AuthProvider>
        <Routes>
          <Route path="/auth/register/provider" element={<RegisterProvider />} />
          <Route path="/auth/register" element={<Register />} />
          <Route path="/auth/verify" element={<div>Verify Route</div>} />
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

function fillNameStep() {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Ama' } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Boateng' } })
}

function fillContactStep(email = 'ama.craft@example.com') {
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: '0201234567' },
  })
}

function fillPasswordStep() {
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.change(screen.getByLabelText(/Confirm password/), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.click(screen.getByLabelText(/I accept the Terms of Service/))
}

/** Drive Role → Name → Contact, landing on the craft step. */
function fillAccountSteps(email) {
  advance()
  fillNameStep()
  advance()
  fillContactStep(email)
  advance()
}

function fillProviderStep() {
  fireEvent.click(screen.getByLabelText(/Individual craftsperson/))
  fireEvent.change(screen.getByLabelText(/Display name/), {
    target: { value: 'Ama the Seamstress' },
  })
  fireEvent.change(screen.getByLabelText(/Headline/), {
    target: { value: 'Custom dresses, finished in 5 days' },
  })
  fireEvent.change(screen.getByLabelText(/Years of experience/), {
    target: { value: '7' },
  })
}

/** Drive every step with valid values, landing on the final password step. */
function fillAllSteps(email) {
  fillAccountSteps(email)
  fillProviderStep()
  advance()
  fillPasswordStep()
}

function submitFinal() {
  fireEvent.submit(
    screen.getByRole('button', { name: /Create provider account/ }).closest('form'),
  )
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/auth/register')) {
      capturedPayload = request
        .clone()
        .json()
        .then((body) => {
          capturedPayload = body
        })
        .catch(() => {})
    }
  })
})
beforeEach(() => {
  setMockSession(false)
  capturedPayload = null
})
afterEach(() => {
  clearToken()
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('RegisterProvider (stepped wizard)', () => {
  it('starts at the role step with the Provider intent pressed', () => {
    renderProvider()

    expect(screen.getByRole('heading', { name: 'Offer your craft' })).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    // Account fields render on their own steps now, not all at once.
    expect(screen.queryByLabelText(/First name/)).not.toBeInTheDocument()
  })

  it('validates the current account step before advancing', () => {
    renderProvider()

    advance()
    advance()

    const summary = screen.getByText('Fix these to continue').closest(
      '.hg-error-summary',
    )
    expect(summary).not.toBeNull()
    expect(screen.getAllByText('Enter your first name.').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Enter your last name.').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByLabelText(/Display name/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Email address/)).not.toBeInTheDocument()
  })

  it('segmented Customer choice navigates to the customer register preserving typed fields', async () => {
    renderProvider()

    advance()
    fillNameStep()
    fireEvent.click(screen.getByRole('button', { name: 'Customer' }))

    expect(
      await screen.findByRole('heading', { name: 'Create your account' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    advance()
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ama')
    expect(screen.getByLabelText(/Last name/)).toHaveValue('Boateng')
  })

  it('advances to the craft step and shows business fields only for BUSINESS', () => {
    renderProvider()

    fillAccountSteps()

    expect(screen.getByText('Step 4 of 5')).toBeInTheDocument()
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()

    // BUSINESS reveals the business-name field.
    fireEvent.click(screen.getByLabelText(/^Business/))
    expect(screen.getByLabelText(/Business name/)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/Individual craftsperson/))
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
  })

  it('validates the craft step without losing the account steps', () => {
    renderProvider()

    fillAccountSteps()
    advance()

    const summary = screen.getByText('Fix these to continue').closest(
      '.hg-error-summary',
    )
    expect(summary).not.toBeNull()
    expect(screen.getAllByText('Choose your provider type.').length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByText('Enter the name customers will see.').length,
    ).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByText('Enter your years of experience (0–60).').length,
    ).toBeGreaterThanOrEqual(1)
    // Still on the craft step: its fields (and the errors) are intact.
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()
  })

  it('submits account + provider basics together and routes to verification', async () => {
    renderProvider()

    fillAllSteps()
    submitFinal()

    expect(await screen.findByText('Verify Route')).toBeInTheDocument()
    await waitFor(() => expect(capturedPayload).toBeTruthy())
    expect(capturedPayload).toMatchObject({
      firstName: 'Ama',
      lastName: 'Boateng',
      email: 'ama.craft@example.com',
      phone: '+233201234567',
      password: 'serene-kente-gold-9',
      provider: {
        providerType: 'INDIVIDUAL',
        displayName: 'Ama the Seamstress',
        yearsOfExperience: 7,
      },
    })
    expect(capturedPayload.consentAcceptedAt).toMatch(/^\d{4}-/)
  })

  it('sends a 409 email collision back to the contact step with the recovery', async () => {
    renderProvider()

    fillAllSteps('demo@handygrid.test')
    submitFinal()

    const matches = await screen.findAllByText('This email already has an account.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toBeInTheDocument()
    // Back on the contact step where the email lives.
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText(/Email address/)).toHaveValue('demo@handygrid.test')
  })

  it('splits 422 errors back onto the step that owns each field', async () => {
    server.use(
      http.post('/api/v1/auth/register', async () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            errors: [
              { field: 'phone', message: 'Enter a valid Ghana phone number.' },
              { field: 'displayName', message: 'Enter the name customers will see.' },
            ],
          },
          { status: 422 },
        ),
      ),
    )
    renderProvider()

    fillAllSteps()
    submitFinal()

    const matches = await screen.findAllByText('Enter a valid Ghana phone number.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    // The account field pulls the wizard back to its step (contact); the
    // craft panel (with the displayName error inline) is not rendered there
    // — the summary carries it until the user returns to the craft step.
    expect(
      screen.getAllByText('Enter the name customers will see.').length,
    ).toBe(1)
    expect(screen.getByLabelText(/Phone number/)).toBeInTheDocument()

    // The contact step is still client-valid, so continuing shows the craft
    // step with its inline error (and clears the stale phone error).
    advance()
    await screen.findAllByText('Enter the name customers will see.')
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()
    expect(
      screen.queryByText('Enter a valid Ghana phone number.'),
    ).not.toBeInTheDocument()
  })
})
