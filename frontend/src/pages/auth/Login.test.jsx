import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { FakeBroadcastChannel, resetFakeChannels } from '../../services/mocks/fakeBroadcastChannel'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken, getToken } from '../../features/auth/tokenStore'
import Login from './Login'

// Seam: the login screen's public contract (flow 2 / ui-spec §2-§3): neutral
// wrong-credentials copy, account-status routing, safe returnTo consumption,
// 429 countdown, the modelled 202 branch, and E.164 phone normalisation.

/** Render Login at `initialPath` with stub destination routes to observe navigation. */
function renderLogin(initialPath = '/auth/login') {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/auth/login" element={<Login />} />
          <Route path="/app" element={<div>Customer App</div>} />
          <Route path="/app/bookings" element={<div>Bookings Page</div>} />
          <Route path="/provider" element={<div>Provider Portal</div>} />
          <Route path="/auth/verify" element={<div>Verify Screen</div>} />
          <Route
            path="/auth/status/suspended"
            element={<div>Suspended Status Screen</div>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

async function submitCredentials(identifier, password) {
  fireEvent.change(screen.getByLabelText(/Email or phone number/), {
    target: { value: identifier },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  })
  fireEvent.submit(screen.getByRole('button', { name: /Sign in/ }).closest('form'))
}

beforeAll(() => {
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)
  server.listen({ onUnhandledRequest: 'error' })
})

beforeEach(() => {
  resetFakeChannels()
  // Sign the visitor out: the shared mock refresh always succeeds.
  server.use(
    http.post('/api/v1/auth/refresh', () =>
      HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
    ),
  )
})

afterEach(() => {
  clearToken()
  server.resetHandlers()
})

afterAll(() => {
  vi.unstubAllGlobals()
  server.close()
})

describe('Login', () => {
  it('renders the split-screen form with correct autocomplete and links', async () => {
    renderLogin()

    const identifier = await screen.findByLabelText(/Email or phone number/)
    expect(identifier).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    )
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toHaveAttribute(
      'href',
      '/auth/forgot-password',
    )
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/auth/register',
    )
  })

  it('shows inline required errors on an empty submit — no network call', async () => {
    renderLogin()

    fireEvent.submit(
      screen.getByRole('button', { name: /Sign in/ }).closest('form'),
    )

    expect(
      await screen.findByText('Enter your email address or phone number.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
  })

  it('shows the neutral wrong-credentials copy and focuses it (no enumeration)', async () => {
    renderLogin()

    await submitCredentials('demo@handygrid.test', 'wrong-password')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'We could not verify those details. Check them and try again.',
    )
    expect(alert.textContent).not.toContain('password')
    await waitFor(() => expect(document.activeElement).toBe(alert))
  })

  it('signs an ACTIVE customer in to their role home', async () => {
    renderLogin()

    await submitCredentials('demo@handygrid.test', 'Password123!')

    expect(await screen.findByText('Customer App')).toBeInTheDocument()
  })

  it('normalises a Ghana 0-phone to E.164 and signs in by phone', async () => {
    let seenIdentifier = null
    server.use(
      http.post('/api/v1/auth/login', async ({ request }) => {
        const body = await request.json()
        seenIdentifier = body.identifier
        return HttpResponse.json(
          {
            accessToken: 'mock-access-token-phone',
            user: {
              publicId: 'usr_mock_demo',
              email: 'demo@handygrid.test',
              phone: '+233241234567',
              firstName: 'Kofi',
              lastName: 'Mensah',
              profileImageUrl: null,
              accountStatus: 'ACTIVE',
              emailVerifiedAt: '2026-11-01T09:00:00Z',
              phoneVerifiedAt: null,
              roles: ['CUSTOMER'],
              permissions: [],
            },
          },
          { status: 200 },
        )
      }),
    )
    renderLogin()

    await submitCredentials('0241234567', 'Password123!')

    expect(await screen.findByText('Customer App')).toBeInTheDocument()
    expect(seenIdentifier).toBe('+233241234567')
  })

  it('returns the visitor to a safe same-origin returnTo after login', async () => {
    renderLogin('/auth/login?returnTo=%2Fapp%2Fbookings')

    await submitCredentials('demo@handygrid.test', 'Password123!')

    expect(await screen.findByText('Bookings Page')).toBeInTheDocument()
  })

  it('ignores an unsafe returnTo and falls back to the role home', async () => {
    renderLogin('/auth/login?returnTo=https://evil.example/phish')

    await submitCredentials('demo@handygrid.test', 'Password123!')

    expect(await screen.findByText('Customer App')).toBeInTheDocument()
  })

  it('routes a PENDING account to verification', async () => {
    renderLogin()

    await submitCredentials('pending@handygrid.test', 'Password123!')

    expect(await screen.findByText('Verify Screen')).toBeInTheDocument()
  })

  it('routes a SUSPENDED account to its status screen', async () => {
    renderLogin()

    await submitCredentials('suspended@handygrid.test', 'Password123!')

    expect(await screen.findByText('Suspended Status Screen')).toBeInTheDocument()
  })

  it('shows the modelled 202 challenge branch without creating a session', async () => {
    renderLogin()

    await submitCredentials('challenge@handygrid.test', 'Password123!')

    expect(
      await screen.findByText(/We sent a sign-in code to your email/),
    ).toBeInTheDocument()
    expect(screen.queryByText('Customer App')).not.toBeInTheDocument()
    // The 202 branch never stores a token (ADR-011: memory or nothing).
    expect(getToken()).toBeNull()
  })

  it('disables the form and counts down a 429 with Retry-After', async () => {
    server.use(
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        ),
      ),
    )
    renderLogin()

    await submitCredentials('demo@handygrid.test', 'Password123!')

    const countdown = await screen.findByText(/Too many attempts/)
    expect(countdown).toHaveTextContent('30 seconds')
    expect(screen.getByRole('button', { name: /Sign in/ })).toBeDisabled()
    expect(screen.getByLabelText(/Email or phone number/)).toBeDisabled()

    // The countdown is live: one real second later the copy moves to 29.
    await new Promise((resolve) => setTimeout(resolve, 1100))
    await waitFor(() => expect(countdown).toHaveTextContent('29 second'))
  })

  it('shows the neutral session-ended note after a logout redirect', async () => {
    renderLogin('/auth/login?reason=signed-out')

    expect(await screen.findByText('You have been signed out.')).toBeInTheDocument()
  })
})
