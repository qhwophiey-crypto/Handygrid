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
function renderLogin(initialPath = '/auth/login', locationState) {
  const url = new URL(initialPath, 'http://localhost')
  const entry =
    locationState === undefined
      ? initialPath
      : { pathname: url.pathname, search: url.search, state: locationState }
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <Routes>
          <Route path="/auth/login" element={<Login />} />
          <Route path="/app" element={<div>Customer App</div>} />
          <Route path="/app/bookings" element={<div>Bookings Page</div>} />
          <Route path="/provider" element={<div>Provider Portal</div>} />
          <Route path="/auth/register" element={<div>Create Account Screen</div>} />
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

/** Mock a successful login for a user holding BOTH portal roles. */
function mockDualRoleLogin() {
  server.use(
    http.post('/api/v1/auth/login', () =>
      HttpResponse.json(
        {
          accessToken: 'mock-access-token-dual',
          user: {
            publicId: 'usr_mock_dual',
            email: 'dual@handygrid.test',
            phone: '+233241234567',
            firstName: 'Kofi',
            lastName: 'Mensah',
            profileImageUrl: null,
            accountStatus: 'ACTIVE',
            emailVerifiedAt: '2026-11-01T09:00:00Z',
            phoneVerifiedAt: null,
            roles: ['CUSTOMER', 'PROVIDER'],
            permissions: [],
          },
        },
        { status: 200 },
      ),
    ),
  )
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

  it('sends an ADMIN only users table account to the customer home, never /admin', async () => {
    renderLogin()

    // Public sign in no longer lands admins in the portal: admins use the
    // dedicated admin sign in page with a separate token. The mocked
    // customer login for admin@handygrid.test carries the ADMIN role only,
    // so the fallback home is /app.
    await submitCredentials('admin@handygrid.test', 'Password123!')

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

  it('signs an unverified PENDING account in to its role home (no verify redirect)', async () => {
    renderLogin()

    // The mock now logs unverified users in (emailVerifiedAt: null); the
    // banner in the shells prompts verification instead of this screen
    // diverting to /auth/verify on a 403 ACCOUNT_PENDING that never comes.
    await submitCredentials('pending@handygrid.test', 'Password123!')

    expect(await screen.findByText('Customer App')).toBeInTheDocument()
    expect(screen.queryByText('Verify Screen')).not.toBeInTheDocument()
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

  it('renders the intent selector on Customer by default, with no destination hint', async () => {
    renderLogin()

    const customer = await screen.findByRole('button', { name: 'Customer' })
    const provider = screen.getByRole('button', { name: 'Provider' })
    expect(customer).toHaveAttribute('aria-pressed', 'true')
    expect(provider).toHaveAttribute('aria-pressed', 'false')
    // The v5 brief: the selector never says where the user will land.
    expect(screen.queryByText(/will land/)).not.toBeInTheDocument()

    fireEvent.click(provider)
    expect(provider).toHaveAttribute('aria-pressed', 'true')
    expect(customer).toHaveAttribute('aria-pressed', 'false')

    // Arrow keys move the selection (and focus) within the group.
    fireEvent.keyDown(provider, { key: 'ArrowRight' })
    expect(customer).toHaveAttribute('aria-pressed', 'true')
    expect(document.activeElement).toBe(customer)
  })

  it('preselects the Provider intent from a /provider returnTo', async () => {
    renderLogin('/auth/login?returnTo=%2Fprovider%2Fjobs')

    expect(
      await screen.findByRole('button', { name: 'Provider' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('preselects the intent from router state, ahead of a returnTo', async () => {
    // The Create-account tab on a register screen navigates here carrying
    // { intent }; it must beat the returnTo-derived preselect (here the
    // /app returnTo alone would preselect Customer).
    renderLogin('/auth/login?returnTo=%2Fapp%2Fbookings', { intent: 'provider' })

    expect(
      await screen.findByRole('button', { name: 'Provider' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Customer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('renders the AuthTabs with Sign in active and navigates to create account', async () => {
    renderLogin()

    const signinTab = await screen.findByRole('tab', { name: 'Sign in' })
    expect(signinTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Create account' })).toHaveAttribute(
      'aria-selected',
      'false',
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }))
    expect(await screen.findByText('Create Account Screen')).toBeInTheDocument()
  })

  it('falls back to the role home when the intent role is not held', async () => {
    renderLogin()

    fireEvent.click(await screen.findByRole('button', { name: 'Provider' }))
    await submitCredentials('demo@handygrid.test', 'Password123!')

    // Customer-only account: the Provider intent cannot override the role.
    expect(await screen.findByText('Customer App')).toBeInTheDocument()
  })

  it('sends a dual-role user to the intent portal', async () => {
    mockDualRoleLogin()
    renderLogin()

    fireEvent.click(await screen.findByRole('button', { name: 'Provider' }))
    await submitCredentials('dual@handygrid.test', 'Password123!')

    expect(await screen.findByText('Provider Portal')).toBeInTheDocument()
  })

  it('lets a sanitised returnTo win over the chosen intent', async () => {
    mockDualRoleLogin()
    renderLogin('/auth/login?returnTo=%2Fapp%2Fbookings')

    fireEvent.click(await screen.findByRole('button', { name: 'Provider' }))
    await submitCredentials('dual@handygrid.test', 'Password123!')

    expect(await screen.findByText('Bookings Page')).toBeInTheDocument()
  })
})
