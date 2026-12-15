import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { render, screen, waitFor } from '@testing-library/react'
import { server } from '../services/mocks/server'
import { setMockSession } from '../services/mocks/handlers'
import { AuthProvider } from '../context/AuthContext'
import { clearToken } from '../features/auth/tokenStore'
import { ADMIN_TOKEN_KEY } from '../services/adminAuthService'
import {
  AdminRequireAuth,
  GuestOnly,
  RequireAuth,
  RequirePermission,
  RequireRole,
  RequireVerified,
  sanitiseReturnTo,
} from './guards'

// Seam: the guard contracts, driven through the real AuthProvider with MSW
// controlling the identity (integration — the guards behave exactly as in the
// app: restoring -> authenticated/unauthenticated), plus the pure returnTo
// sanitiser (grill Q32: same-origin relative paths only).

const ACTIVE_CUSTOMER = {
  publicId: 'usr_t1',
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
}

const userWith = (overrides) => ({ ...ACTIVE_CUSTOMER, ...overrides })

const SCREENS = {
  '/auth/login': 'Login Page',
  '/auth/verify': 'Verify Page',
  '/auth/status/suspended': 'Status Page',
  '/app': 'Customer Home',
  '/provider': 'Provider Home',
  '/admin': 'Admin Home',
}

function LoginProbe() {
  const { search } = useLocation()
  return <div>Login Page {search}</div>
}

/**
 * Render `element` AT `path` with the app's real providers; every other
 * screen route exists as a redirect target. `user` overrides GET /users/me;
 * null forces the refresh to fail (signed out).
 */
function renderGuarded(path, element, { user = ACTIVE_CUSTOMER } = {}) {
  if (user === null) {
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    )
  } else {
    server.use(http.get('/api/v1/users/me', () => HttpResponse.json(user)))
  }

  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          {Object.entries(SCREENS)
            .filter(([screenPath]) => screenPath !== path)
            .map(([screenPath, label]) =>
              screenPath === '/auth/login' ? (
                <Route key={screenPath} path={screenPath} element={<LoginProbe />} />
              ) : (
                <Route key={screenPath} path={screenPath} element={<div>{label}</div>} />
              ),
            )}
          <Route path="*" element={element} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  // The default guard journey boots through the shared refresh handler,
  // which needs an open mock session (see services/mocks/handlers.js).
  setMockSession(true)
  window.localStorage.removeItem(ADMIN_TOKEN_KEY)
})
afterEach(() => {
  server.resetHandlers()
  setMockSession(false)
  clearToken()
  window.localStorage.removeItem(ADMIN_TOKEN_KEY)
})
afterAll(() => server.close())

describe('sanitiseReturnTo (grill Q32)', () => {
  it('keeps same-origin relative paths', () => {
    expect(sanitiseReturnTo('/app/bookings?tab=1')).toBe('/app/bookings?tab=1')
    expect(sanitiseReturnTo('/auth/verify')).toBe('/auth/verify')
    expect(sanitiseReturnTo('/')).toBe('/')
  })

  it('drops absolute, protocol-relative, backslash and encoded attacks', () => {
    expect(sanitiseReturnTo('//evil.com')).toBeUndefined()
    expect(sanitiseReturnTo('https://evil.com')).toBeUndefined()
    expect(sanitiseReturnTo('/\\evil.com')).toBeUndefined()
    expect(sanitiseReturnTo('\\/evil.com')).toBeUndefined()
    expect(sanitiseReturnTo('/%2F%2Fevil.com')).toBeUndefined()
    expect(sanitiseReturnTo('%2f%2fevil.com')).toBeUndefined()
    expect(sanitiseReturnTo('/app?next=https://evil.com')).toBeUndefined()
  })

  it('drops empty and non-string values', () => {
    expect(sanitiseReturnTo('')).toBeUndefined()
    expect(sanitiseReturnTo(null)).toBeUndefined()
    expect(sanitiseReturnTo(undefined)).toBeUndefined()
  })
})

describe('RequireAuth', () => {
  it('shows the splash first, then the content once restored', async () => {
    renderGuarded(
      '/protected',
      <RequireAuth>
        <div>Protected Content</div>
      </RequireAuth>,
    )

    // During restore: the splash, never a flash of login or content.
    expect(screen.getByText('Restoring your session…')).toBeInTheDocument()

    await waitFor(() =>
      expect(screen.getByText('Protected Content')).toBeInTheDocument(),
    )
  })

  it('redirects signed-out users to login with a safe returnTo', async () => {
    renderGuarded(
      '/protected?tab=1',
      <RequireAuth>
        <div>Protected Content</div>
      </RequireAuth>,
      { user: null },
    )

    await waitFor(() => expect(screen.getByText(/Login Page/)).toBeInTheDocument())
    expect(screen.getByText(/returnTo=/)).toHaveTextContent(
      'returnTo=%2Fprotected%3Ftab%3D1',
    )
  })

  it('redirects the root path with returnTo=/ (a safe relative path)', async () => {
    renderGuarded(
      '/',
      <RequireAuth>
        <div>Protected Content</div>
      </RequireAuth>,
      { user: null },
    )

    await waitFor(() => expect(screen.getByText(/Login Page/)).toBeInTheDocument())
    expect(screen.getByText(/Login Page/)).toHaveTextContent('returnTo=%2F')
  })
})

describe('GuestOnly', () => {
  it('sends a signed-in user to their role home instead of the guest page', async () => {
    renderGuarded(
      '/auth/login',
      <GuestOnly>
        <div>Guest Content</div>
      </GuestOnly>,
    )

    await waitFor(() =>
      expect(screen.getByText('Customer Home')).toBeInTheDocument(),
    )
    expect(screen.queryByText('Guest Content')).not.toBeInTheDocument()
  })

  it('lets signed-out users through', async () => {
    renderGuarded(
      '/auth/login',
      <GuestOnly>
        <div>Guest Content</div>
      </GuestOnly>,
      { user: null },
    )

    await waitFor(() =>
      expect(screen.getByText('Guest Content')).toBeInTheDocument(),
    )
  })
})

describe('RequireRole', () => {
  const providerOnly = userWith({ roles: ['PROVIDER'] })

  it('renders for a matching role', async () => {
    renderGuarded(
      '/protected',
      <RequireRole role="PROVIDER">
        <div>Provider Content</div>
      </RequireRole>,
      { user: providerOnly },
    )

    await waitFor(() =>
      expect(screen.getByText('Provider Content')).toBeInTheDocument(),
    )
  })

  it('shows 403 for a user without the role', async () => {
    renderGuarded(
      '/protected',
      <RequireRole role="ADMIN">
        <div>Admin Content</div>
      </RequireRole>,
    )

    await waitFor(() =>
      expect(
        screen.getByText('You do not have access to that area'),
      ).toBeInTheDocument(),
    )
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })

  it('accepts any of several roles', async () => {
    renderGuarded(
      '/protected',
      <RequireRole role={['PROVIDER', 'ADMIN']}>
        <div>Staff Content</div>
      </RequireRole>,
      { user: providerOnly },
    )

    await waitFor(() =>
      expect(screen.getByText('Staff Content')).toBeInTheDocument(),
    )
  })

  it('redirects a signed-out visitor to login, not a 403 (PR #3)', async () => {
    renderGuarded(
      '/protected',
      <RequireRole role="PROVIDER">
        <div>Provider Content</div>
      </RequireRole>,
      { user: null },
    )

    await waitFor(() => expect(screen.getByText(/Login Page/)).toBeInTheDocument())
    expect(screen.getByText(/Login Page/)).toHaveTextContent('returnTo=%2Fprotected')
  })
})

describe('RequirePermission', () => {
  it('renders when the API returns the permission (wired for Q18)', async () => {
    renderGuarded(
      '/protected',
      <RequirePermission permission="users.read.all">
        <div>Permitted Content</div>
      </RequirePermission>,
      { user: userWith({ permissions: ['users.read.all'] }) },
    )

    await waitFor(() =>
      expect(screen.getByText('Permitted Content')).toBeInTheDocument(),
    )
  })

  it('redirects a signed-out visitor to login (PR #3)', async () => {
    renderGuarded(
      '/protected',
      <RequirePermission permission="users.read.all">
        <div>Permitted Content</div>
      </RequirePermission>,
      { user: null },
    )

    await waitFor(() => expect(screen.getByText(/Login Page/)).toBeInTheDocument())
    expect(screen.queryByText('You do not have access to that area')).not.toBeInTheDocument()
  })

  it('shows 403 without the permission', async () => {
    renderGuarded(
      '/protected',
      <RequirePermission permission="users.read.all">
        <div>Permitted Content</div>
      </RequirePermission>,
    )

    await waitFor(() =>
      expect(
        screen.getByText('You do not have access to that area'),
      ).toBeInTheDocument(),
    )
  })
})

describe('RequireVerified', () => {
  it('lets ACTIVE users through', async () => {
    renderGuarded(
      '/protected',
      <RequireVerified>
        <div>Verified Content</div>
      </RequireVerified>,
    )

    await waitFor(() =>
      expect(screen.getByText('Verified Content')).toBeInTheDocument(),
    )
  })

  it('routes PENDING users to verification', async () => {
    renderGuarded(
      '/protected',
      <RequireVerified>
        <div>Verified Content</div>
      </RequireVerified>,
      { user: userWith({ accountStatus: 'PENDING' }) },
    )

    await waitFor(() => expect(screen.getByText('Verify Page')).toBeInTheDocument())
  })

  it('routes blocked states to their status page', async () => {
    renderGuarded(
      '/protected',
      <RequireVerified>
        <div>Verified Content</div>
      </RequireVerified>,
      { user: userWith({ accountStatus: 'SUSPENDED' }) },
    )

    await waitFor(() => expect(screen.getByText('Status Page')).toBeInTheDocument())
  })
})

describe('AdminRequireAuth', () => {
  function renderAdminGuarded(path, { signedIn = false } = {}) {
    if (signedIn) {
      window.localStorage.setItem(ADMIN_TOKEN_KEY, 'mock-admin-token')
    }
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/login" element={<LoginProbe />} />
          <Route
            path="*"
            element={
              <AdminRequireAuth>
                <div>Admin Content</div>
              </AdminRequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('redirects to the admin sign in page with the intended path as returnTo when no admin token is stored', async () => {
    renderAdminGuarded('/admin/customers?tab=active')

    await waitFor(() => expect(screen.getByText(/Login Page/)).toBeInTheDocument())
    expect(screen.getByText(/Login Page/)).toHaveTextContent(
      'returnTo=%2Fadmin%2Fcustomers%3Ftab%3Dactive',
    )
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })

  it('renders the admin content when an admin token is stored', async () => {
    renderAdminGuarded('/admin/customers', { signedIn: true })

    await waitFor(() => expect(screen.getByText('Admin Content')).toBeInTheDocument())
    expect(screen.queryByText(/Login Page/)).not.toBeInTheDocument()
  })
})
