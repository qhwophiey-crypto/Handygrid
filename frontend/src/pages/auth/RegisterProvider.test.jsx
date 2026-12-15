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

// Seam: the provider form (flow 1: same account fields + provider basics
// with its own accent and copy). One submit at the end: account + provider
// basics ride together (B-1 provider extension). Server errors split back
// onto the step that owns each field.
//
// Two-step restructure (v7/v8 auth): step 1 Account = the shared account
// fields in one flow (Name → Contact → Password + consent, as on the
// customer single page), step 2 Your craft = the provider basics.
// Continue on step 1 gates on the account validation; the final submit
// revalidates all and jumps to the owning step (1 or 2). Tests drive the
// two steps; payload keys, messages and server-split assertions are
// preserved on whichever step now owns the field.

let capturedPayload = null

function renderProvider(locationState) {
  const entry =
    locationState === undefined
      ? '/auth/register/provider'
      : { pathname: '/auth/register/provider', state: locationState }
  render(
    <MemoryRouter initialEntries={[entry]}>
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

/** Submit the Account step's Continue button (advances when valid). */
function advance() {
  fireEvent.submit(
    screen.getByRole('button', { name: /Continue/ }).closest('form'),
  )
}

function fillNameStep() {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Ama' } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Boateng' } })
}

function fillContactStep(email = 'ama.craft@example.com', phone = '0551234567') {
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: phone },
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

/** Fill the step-1 account fields (all on the Account step now). */
function fillAccountSteps(email, phone) {
  fillNameStep()
  fillContactStep(email, phone)
  fillPasswordStep()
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

/** Drive both steps with valid values, landing on the craft step. */
function fillAllSteps(email, phone) {
  fillAccountSteps(email, phone)
  advance()
  fillProviderStep()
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

describe('RegisterProvider (two-step form)', () => {
  it('starts at the Account step with the Provider intent pressed', () => {
    renderProvider()

    expect(screen.getByRole('heading', { name: 'Offer your craft' })).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(screen.getByTestId('auth-step-progress')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    // Step 1 (Account) renders the whole shared account set at once; the
    // craft fields (incl. business name) wait for step 2.
    expect(screen.getByLabelText(/First name/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toBeInTheDocument()
    expect(screen.getByLabelText('Password', { exact: true })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Display name/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continue/ })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Create provider account' }),
    ).not.toBeInTheDocument()
  })

  it('preselects the segmented intent from router state', () => {
    // Arriving with a carried Customer intent preselects the segmented
    // control (route default is Provider).
    renderProvider({ intent: 'customer' })

    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Provider' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('validates the Account step on Continue before advancing (inline only, focuses first invalid)', async () => {
    renderProvider()

    advance()

    // Continue is gated by the account validation: every account field's
    // error shows inline on step 1, and the craft step is not reached.
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(document.querySelector('.hg-error-summary')).toBeNull()
    expect(screen.getByText('Enter your first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your last name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(
      screen.getByText('Enter a valid Ghana phone number, e.g. 024 123 4567.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Choose a password.')).toBeInTheDocument()
    expect(screen.getByText('Accept the terms to continue.')).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Display name/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText(/First name/)),
    )
  })

  it('segmented Customer choice navigates to the customer register preserving typed fields', async () => {
    renderProvider()

    fillNameStep()
    fireEvent.click(screen.getByRole('button', { name: 'Customer' }))

    expect(
      await screen.findByRole('heading', { name: 'Create your account' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    // The customer single page renders the carried name fields directly.
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ama')
    expect(screen.getByLabelText(/Last name/)).toHaveValue('Boateng')
  })

  it('advances to the craft step and shows business fields only for BUSINESS', () => {
    renderProvider()

    fillAccountSteps()
    // The business field is not on the Account step.
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
    advance()

    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()

    // BUSINESS reveals the business-name field.
    fireEvent.click(screen.getByLabelText(/^Business/))
    expect(screen.getByLabelText(/Business name/)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/Individual craftsperson/))
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
  })

  it('validates the craft step on final submit without losing it (inline only)', () => {
    renderProvider()

    fillAccountSteps()
    advance()
    submitFinal()

    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(document.querySelector('.hg-error-summary')).toBeNull()
    expect(screen.getByText('Choose your provider type.')).toBeInTheDocument()
    expect(
      screen.getByText('Enter the name customers will see.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Enter your years of experience (0 to 60).'),
    ).toBeInTheDocument()
    // Still on the craft step: its fields (and the errors) are intact.
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()
  })

  it('Back returns to the Account step preserving typed account and craft values', () => {
    renderProvider()

    fillAccountSteps()
    advance()
    fireEvent.click(screen.getByLabelText(/Individual craftsperson/))
    fireEvent.change(screen.getByLabelText(/Display name/), {
      target: { value: 'Ama the Seamstress' },
    })
    fireEvent.change(screen.getByLabelText(/Years of experience/), {
      target: { value: '7' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/First name/)).toHaveValue('Ama')
    expect(screen.getByLabelText(/Email address/)).toHaveValue(
      'ama.craft@example.com',
    )
    expect(screen.getByLabelText('Password', { exact: true })).toHaveValue(
      'serene-kente-gold-9',
    )

    advance()

    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/Display name/)).toHaveValue(
      'Ama the Seamstress',
    )
    expect(screen.getByLabelText(/Years of experience/)).toHaveValue(7)
    expect(screen.getByLabelText(/Individual craftsperson/)).toBeChecked()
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
      phone: '+233551234567',
      password: 'serene-kente-gold-9',
      provider: {
        providerType: 'INDIVIDUAL',
        displayName: 'Ama the Seamstress',
        yearsOfExperience: 7,
      },
    })
    expect(capturedPayload.consentAcceptedAt).toMatch(/^\d{4}-/)
  })

  it('sends a 409 EMAIL_TAKEN collision back to the Account step with the recovery', async () => {
    renderProvider()

    fillAllSteps('demo@handygrid.test')
    submitFinal()

    expect(
      await screen.findByText('This email already has an account.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toBeInTheDocument()
    // Back on the Account step (step 1) where the email lives.
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText(/Email address/)).toHaveValue('demo@handygrid.test')
  })

  it('sends a 409 PHONE_TAKEN collision back to the Account step on the phone field', async () => {
    renderProvider()

    // New email; this phone (0201234567) is the seeded provider account's
    // number — the mock answers 409 PHONE_TAKEN.
    fillAllSteps('brand.new.craft@example.com', '0201234567')
    submitFinal()

    expect(
      await screen.findByText('This phone number already has an account.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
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

    expect(
      await screen.findByText('Enter a valid Ghana phone number.'),
    ).toBeInTheDocument()
    // The account field pulls the form back to its step (Account, step 1);
    // the craft panel is not rendered there, so its displayName error is
    // not displayed here either (no summary carries it anymore) — it
    // surfaces inline once the user returns to the craft step.
    expect(screen.queryByText('Fix these to continue')).not.toBeInTheDocument()
    expect(
      screen.queryByText('Enter the name customers will see.'),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone number/)).toBeInTheDocument()

    // The Account step is still client-valid, so continuing shows the craft
    // step with its inline error (and clears the stale phone error).
    advance()
    await screen.findByText('Enter the name customers will see.')
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()
    expect(
      screen.queryByText('Enter a valid Ghana phone number.'),
    ).not.toBeInTheDocument()
  })
})
