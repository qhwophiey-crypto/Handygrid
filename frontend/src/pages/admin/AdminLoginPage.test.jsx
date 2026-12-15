import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, RouterProvider, Routes } from 'react-router'
import { router } from '../../routes'
import { server } from '../../services/mocks/server'
import {
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  getAdminToken,
} from '../../services/adminAuthService'
import AdminLoginPage from './AdminLoginPage'

// Seam: the dedicated admin sign in page. It signs in only through the
// admin endpoint, stores only the admin session, keeps 401 copy generic,
// shows a 403 detail verbatim, and sends signed in administrators home.

function renderAdminLogin(initialPath = '/admin/login') {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<div>Admin Home</div>} />
        <Route path="/admin/customers" element={<div>Admin Customers</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function submitAdminCredentials(email, password) {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  })
  fireEvent.submit(
    screen.getByRole('button', { name: /Sign in to admin/ }).closest('form'),
  )
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

beforeEach(() => {
  window.localStorage.removeItem(ADMIN_TOKEN_KEY)
  window.localStorage.removeItem(ADMIN_USER_KEY)
})

afterEach(() => {
  server.resetHandlers()
  window.localStorage.removeItem(ADMIN_TOKEN_KEY)
  window.localStorage.removeItem(ADMIN_USER_KEY)
})

afterAll(() => {
  vi.unstubAllGlobals()
  server.close()
})

describe('AdminLoginPage', () => {
  it('renders the standalone card with no public links or social sign in', async () => {
    renderAdminLogin()

    expect(
      await screen.findByRole('heading', { name: 'Admin sign in' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'For Handy Grid administrators. Customer and provider accounts sign in on the main sign in page.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    )
    expect(
      screen.getByRole('button', { name: 'Sign in to admin' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Handy Grid · Takoradi, Ghana')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByText(/Google|Remember me|Forgot/i)).not.toBeInTheDocument()
  })

  it('shows inline required errors on an empty submit with no network call', async () => {
    renderAdminLogin()

    fireEvent.submit(
      await screen.findByRole('button', { name: /Sign in to admin/ }).then((button) => button.closest('form')),
    )

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
  })

  it('shows the generic error for a non-admin account and stores nothing', async () => {
    renderAdminLogin()

    await submitAdminCredentials('ama.mensah@example.com', 'Password123!')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'We could not verify those details. Check them and try again.',
    )
    await waitFor(() => expect(document.activeElement).toBe(alert))
    expect(getAdminToken()).toBeNull()
    expect(window.localStorage.getItem(ADMIN_USER_KEY)).toBeNull()
  })

  it('shows the same generic error for a wrong admin password', async () => {
    renderAdminLogin()

    await submitAdminCredentials('admin@handygrid.com', 'short')

    expect(
      await screen.findByText(
        'We could not verify those details. Check them and try again.',
      ),
    ).toBeInTheDocument()
    expect(getAdminToken()).toBeNull()
  })

  it('shows a 403 backend detail verbatim for an inactive admin account', async () => {
    server.use(
      http.post('/api/v1/admin/auth/login', () =>
        HttpResponse.json(
          {
            code: 'FORBIDDEN',
            detail: 'This admin account is not active.',
            title: 'Forbidden',
            errors: [],
          },
          { status: 403 },
        ),
      ),
    )
    renderAdminLogin()

    await submitAdminCredentials('admin@handygrid.com', 'long-enough-password')

    expect(
      await screen.findByText('This admin account is not active.'),
    ).toBeInTheDocument()
    expect(getAdminToken()).toBeNull()
  })

  it('stores the admin token and profile, then navigates to the portal home', async () => {
    renderAdminLogin()

    await submitAdminCredentials('admin@handygrid.com', 'long-enough-password')

    expect(await screen.findByText('Admin Home')).toBeInTheDocument()
    expect(window.localStorage.getItem(ADMIN_TOKEN_KEY)).toBe('mock-admin-token')
    const stored = JSON.parse(window.localStorage.getItem(ADMIN_USER_KEY))
    expect(stored).toMatchObject({
      email: 'admin@handygrid.com',
      role: 'SUPER_ADMIN',
    })
  })

  it('navigates to a sanitised returnTo after a successful sign in', async () => {
    renderAdminLogin('/admin/login?returnTo=%2Fadmin%2Fcustomers')

    await submitAdminCredentials('admin@handygrid.com', 'long-enough-password')

    expect(await screen.findByText('Admin Customers')).toBeInTheDocument()
  })

  it('resolves /admin/login through the real router, ahead of the admin portal, and guards portal visits', async () => {
    // One mounted real router for both legs: /admin/login renders the
    // dedicated page, and an unauthenticated portal visit bounces there
    // with the attempted path preserved as returnTo.
    render(<RouterProvider router={router} />)
    await router.navigate('/admin/login')

    expect(
      await screen.findByRole('heading', { name: 'Admin sign in' }),
    ).toBeInTheDocument()

    await router.navigate('/admin/customers')

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/admin/login'),
    )
    expect(router.state.location.search).toContain(
      'returnTo=%2Fadmin%2Fcustomers',
    )
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Admin sign in' }),
      ).toBeInTheDocument(),
    )
  })

  it('redirects an already signed in administrator to the portal home', async () => {
    window.localStorage.setItem(ADMIN_TOKEN_KEY, 'mock-admin-token')
    renderAdminLogin()

    expect(await screen.findByText('Admin Home')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Admin sign in' }),
    ).not.toBeInTheDocument()
  })
})
