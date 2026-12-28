import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { render, screen } from '@testing-library/react'
import { RouterProvider } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { clearToken } from '../../features/auth/tokenStore'
import { router } from '../../routes'

// HG-08 completeness pin: every auth screen the app links to must be routed
// and render with interactive content, and the legacy ABK URLs (/sign-in,
// /create-account) must redirect into the real auth pages instead of the
// 404 screen.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => setMockSession(false))
afterEach(() => {
  clearToken()
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

const AUTH_SCREENS = [
  { path: '/auth/login', heading: 'Welcome back' },
  { path: '/auth/register', heading: 'Create your account' },
  { path: '/auth/register/provider', heading: 'Offer your craft' },
  { path: '/auth/forgot-password', heading: 'Forgot your password?' },
]

describe('Auth screens are complete and reachable (HG-08)', () => {
  it.each(AUTH_SCREENS)('$path renders $heading with form controls', async ({ path, heading }) => {
    render(<RouterProvider router={router} />)
    await router.navigate(path)

    expect(
      await screen.findByRole('heading', { name: heading }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(document.querySelectorAll('input, button').length).toBeGreaterThan(2)
  })

  it('redirects legacy /sign-in to the real login page', async () => {
    render(<RouterProvider router={router} />)
    await router.navigate('/sign-in')

    expect(
      await screen.findByRole('heading', { name: 'Welcome back' }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/auth/login')
  })

  it('redirects legacy /create-account to the real register page', async () => {
    render(<RouterProvider router={router} />)
    await router.navigate('/create-account')

    expect(
      await screen.findByRole('heading', { name: 'Create your account' }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/auth/register')
  })

  it('redirects /create-account?intent=provider to provider registration', async () => {
    render(<RouterProvider router={router} />)
    await router.navigate('/create-account?intent=provider')

    expect(
      await screen.findByRole('heading', { name: 'Offer your craft' }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/auth/register/provider')
  })

  it('registers through the real endpoint and lands on verification', async () => {
    server.use(
      http.post('/api/v1/auth/register', () =>
        HttpResponse.json({ status: 'PENDING', nextStep: 'EMAIL_VERIFICATION' }, { status: 201 }),
      ),
    )
    render(<RouterProvider router={router} />)
    await router.navigate('/auth/register')

    const { fireEvent } = await import('@testing-library/react')
    // Wait for GuestOnly's boot check to finish before touching fields.
    await screen.findByLabelText(/First name/, {}, { timeout: 5000 })
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Ama' } })
    fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Mensah' } })
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: 'fresh.flow@example.com' },
    })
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
    fireEvent.submit(
      screen.getByRole('button', { name: /Create account/ }).closest('form'),
    )

    expect(
      await screen.findByRole('heading', { name: /Check your email/ }, { timeout: 5000 }),
    ).toBeInTheDocument()
  })
})

