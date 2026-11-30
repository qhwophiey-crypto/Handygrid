import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import ForgotPassword from './ForgotPassword'

// Seam: the forgot screen (flow 4): ONE field, the SAME neutral confirmation
// whether or not the account exists (no enumeration), inline validation, and
// the shared 429 cooldown armed from the server's Retry-After.

function renderForgot() {
  render(
    <MemoryRouter initialEntries={['/auth/forgot-password']}>
      <AuthProvider>
        <ForgotPassword />
      </AuthProvider>
    </MemoryRouter>,
  )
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

describe('ForgotPassword', () => {
  it('renders the single email field and the send action', () => {
    renderForgot()

    expect(
      screen.getByRole('heading', { name: 'Forgot your password?' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Send reset link' }),
    ).toBeInTheDocument()
  })

  it('focuses the inline error on an empty submit', () => {
    renderForgot()

    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(
      screen.getByText('Enter the email address you registered with.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Email address/)).toHaveFocus()
  })

  it('gives the SAME neutral confirmation for a known and an unknown address', async () => {
    renderForgot()
    const known = screen.getByLabelText(/Email address/)

    await fireEvent.change(known, { target: { value: 'demo@handygrid.test' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    const knownConfirmation = await screen.findByTestId('forgot-address')
    expect(knownConfirmation).toHaveTextContent('demo@handygrid.test')
    expect(
      screen.getByText(/If an account exists for/, { exact: false }),
    ).toBeInTheDocument()

    // Fresh screen for an address the mock does NOT know.
    fireEvent.click(screen.getByRole('link', { name: /try again/ }))
    const unknown = screen.getByLabelText(/Email address/)
    await fireEvent.change(unknown, { target: { value: 'stranger@example.com' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByTestId('forgot-address')).toHaveTextContent(
      'stranger@example.com',
    )
    // Identical neutral copy for both — no "account not found" branch exists.
    expect(screen.getByText(/we sent a link/)).toBeInTheDocument()
  })

  it('arms the shared cooldown on 429 with the server value', async () => {
    server.use(
      http.post('/api/v1/auth/password/forgot', () =>
        HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        ),
      ),
    )
    renderForgot()

    await fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: 'demo@handygrid.test' },
    })
    await fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByText(/Too many requests/)).toHaveTextContent(
      '30 seconds',
    )
    expect(screen.getByRole('button', { name: /Send reset link/ })).toBeDisabled()
  })
})
