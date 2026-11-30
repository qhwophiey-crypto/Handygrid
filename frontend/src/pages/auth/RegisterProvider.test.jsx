import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken } from '../../features/auth/tokenStore'
import RegisterProvider from './RegisterProvider'

// Seam: the two-step provider wizard (flow 1: same account step + provider
// basics with its own accent and copy). One submit at the end: account +
// provider basics ride together (B-1 provider extension). Server errors
// split back onto the step that owns each field.

let capturedPayload = null

function renderProvider() {
  render(
    <MemoryRouter initialEntries={['/auth/register/provider']}>
      <AuthProvider>
        <Routes>
          <Route path="/auth/register/provider" element={<RegisterProvider />} />
          <Route path="/auth/register" element={<div>Customer Register</div>} />
          <Route path="/auth/verify" element={<div>Verify Route</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

function fillAccountStep() {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Ama' } })
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Boateng' } })
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: 'ama.craft@example.com' },
  })
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: '0201234567' },
  })
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.change(screen.getByLabelText(/Confirm password/), {
    target: { value: 'serene-kente-gold-9' },
  })
  fireEvent.click(screen.getByLabelText(/I accept the Terms of Service/))
}

function continueToStep2() {
  fireEvent.submit(
    screen.getByRole('button', { name: /Continue/ }).closest('form'),
  )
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

describe('RegisterProvider (two steps)', () => {
  it('starts at the account step with both steps announced', () => {
    renderProvider()

    expect(screen.getByRole('heading', { name: 'Offer your craft' })).toBeInTheDocument()
    expect(screen.getByText('Your account')).toBeInTheDocument()
    expect(screen.getByText('Your craft')).toBeInTheDocument()
    expect(screen.getByLabelText(/First name/)).toBeInTheDocument()
  })

  it('validates the account step before advancing', () => {
    renderProvider()

    continueToStep2()

    const summary = screen.getByText('Fix these to continue').closest(
      '.hg-error-summary',
    )
    expect(summary).not.toBeNull()
    expect(screen.getAllByText('Enter your first name.').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByLabelText(/Display name/)).not.toBeInTheDocument()
  })

  it('advances to the provider step and shows business fields only for BUSINESS', () => {
    renderProvider()

    fillAccountStep()
    continueToStep2()

    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()

    // BUSINESS reveals the business-name field.
    fireEvent.click(screen.getByLabelText(/^Business/))
    expect(screen.getByLabelText(/Business name/)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/Individual craftsperson/))
    expect(screen.queryByLabelText(/Business name/)).not.toBeInTheDocument()
  })

  it('validates the provider step without losing step 1', () => {
    renderProvider()

    fillAccountStep()
    continueToStep2()
    fireEvent.submit(
      screen.getByRole('button', { name: /Create provider account/ }).closest('form'),
    )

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
  })

  it('submits account + provider basics together and routes to verification', async () => {
    renderProvider()

    fillAccountStep()
    continueToStep2()
    fillProviderStep()
    fireEvent.submit(
      screen.getByRole('button', { name: /Create provider account/ }).closest('form'),
    )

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

  it('sends a 409 email collision back to the account step with the recovery', async () => {
    renderProvider()

    fillAccountStep()
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: 'demo@handygrid.test' },
    })
    continueToStep2()
    fillProviderStep()
    fireEvent.submit(
      screen.getByRole('button', { name: /Create provider account/ }).closest('form'),
    )

    const matches = await screen.findAllByText('This email already has an account.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toBeInTheDocument()
    // Back on step 1 where the email lives.
    expect(screen.getByLabelText(/First name/)).toBeInTheDocument()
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

    fillAccountStep()
    continueToStep2()
    fillProviderStep()
    fireEvent.submit(
      screen.getByRole('button', { name: /Create provider account/ }).closest('form'),
    )

    const matches = await screen.findAllByText('Enter a valid Ghana phone number.')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    // The account field pulls the wizard back to step 1; the step-2 panel
    // (with the displayName error inline) is not rendered there — the summary
    // carries it until the user returns to step 2.
    expect(
      screen.getAllByText('Enter the name customers will see.').length,
    ).toBe(1)
    expect(screen.getByLabelText(/First name/)).toBeInTheDocument()

    // Step 1 is still valid, so continuing shows step 2 with its inline error.
    continueToStep2()
    await screen.findAllByText('Enter the name customers will see.')
    expect(screen.getByLabelText(/Display name/)).toBeInTheDocument()
  })
})
