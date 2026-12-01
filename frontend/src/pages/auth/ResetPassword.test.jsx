import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import ResetPassword from './ResetPassword'

// Seam: the reset screen (flow 4): the token is read ONCE from the URL and
// stripped from the address bar/history, the route pins
// Referrer-Policy: no-referrer via the document meta while mounted, the
// checklist guards the new password (server authoritative on 422), 410 is
// the recovery path, 204 draws the check and lands on the login gate.

/** Shows the router's current search string so the strip is observable. */
function SearchProbe({ children }) {
  const location = useLocation()
  return (
    <>
      <div data-testid="search-probe">{location.search}</div>
      <Routes>{children}</Routes>
    </>
  )
}

function renderReset(path = '/auth/reset-password?token=reset-valid-token') {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <SearchProbe>
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          <Route path="/auth/login" element={<div>Login Route</div>} />
          <Route path="/auth/forgot-password" element={<div>Forgot Route</div>} />
        </SearchProbe>
      </AuthProvider>
    </MemoryRouter>,
  )
  return view
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  setMockSession(false)
})
afterEach(() => {
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('ResetPassword', () => {
  it('reads the token once and strips it from the address bar', async () => {
    renderReset()

    // The form is usable (token captured in state)…
    expect(
      screen.getByRole('heading', { name: 'Set a new password' }),
    ).toBeInTheDocument()
    // …while the URL itself no longer carries the token (flow 4:
    // history.replaceState; react-router's replace does it under the hood).
    await waitFor(() =>
      expect(screen.getByTestId('search-probe')).toHaveTextContent(''),
    )
  })

  it('pins Referrer-Policy no-referrer while mounted and restores it after', async () => {
    const { unmount } = renderReset()

    const meta = await waitFor(() => {
      const found = document.querySelector('meta[name="referrer"]')
      expect(found).not.toBeNull()
      return found
    })
    expect(meta.getAttribute('content')).toBe('no-referrer')

    // Leaving the route restores exactly what was there (nothing).
    unmount()
    expect(document.querySelector('meta[name="referrer"]')).toBeNull()
  })

  it('guards a weak password with the checklist before anything is sent', () => {
    renderReset()

    fireEvent.change(screen.getByLabelText(/New password/), {
      target: { value: 'short' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(
      screen.getByText(/Meet every password rule below before continuing/),
    ).toBeInTheDocument()
  })

  it('sets the password, draws the check and lands on the login gate', async () => {
    renderReset()

    fireEvent.change(screen.getByLabelText(/New password/), {
      target: { value: 'serene-kente-gold-9' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(await screen.findByTestId('reset-success')).toHaveTextContent(
      'Password set — sign in with the new one.',
    )
    expect(
      await screen.findByText('Login Route', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('shows the invalid/used recovery dead-end on 410 (not the form)', async () => {
    server.use(
      http.post('/api/v1/auth/password/reset', () =>
        HttpResponse.json({ code: 'RESET_TOKEN_INVALID' }, { status: 410 }),
      ),
    )
    renderReset()

    fireEvent.change(screen.getByLabelText(/New password/), {
      target: { value: 'serene-kente-gold-9' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(
      await screen.findByText(/invalid or was already used/),
    ).toBeInTheDocument()
    const recovery = screen.getByRole('link', { name: 'Request a new link' })
    expect(recovery).toHaveAttribute('href', '/auth/forgot-password')
    // Dead-end means no retry form.
    expect(screen.queryByLabelText(/New password/)).not.toBeInTheDocument()
  })

  it('names an expired token so the copy matches the problem', async () => {
    renderReset('/auth/reset-password?token=reset-expired-token')

    fireEvent.change(screen.getByLabelText(/New password/), {
      target: { value: 'serene-kente-gold-9' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(await screen.findByText(/This link expired/)).toBeInTheDocument()
  })

  it('takes the server-authoritative 422 inline under the field', async () => {
    server.use(
      http.post('/api/v1/auth/password/reset', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            errors: [{ field: 'password', message: 'Use at least 8 characters.' }],
          },
          { status: 422 },
        ),
      ),
    )
    renderReset()

    fireEvent.change(screen.getByLabelText(/New password/), {
      target: { value: 'serene-kente-gold-9' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

    expect(
      await screen.findByText('Use at least 8 characters.'),
    ).toBeInTheDocument()
    // The form survives a 422 — fix and retry.
    expect(screen.getByLabelText(/New password/)).toBeInTheDocument()
  })

  it('gives the recovery path on a direct visit without a token', () => {
    renderReset('/auth/reset-password')

    expect(screen.getByRole('heading', { name: 'That link is no good' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/auth/forgot-password',
    )
    expect(screen.queryByLabelText(/New password/)).not.toBeInTheDocument()
  })
})
