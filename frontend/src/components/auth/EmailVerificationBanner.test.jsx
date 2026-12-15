import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import EmailVerificationBanner from './EmailVerificationBanner'

// Seam: the banner shows only to authenticated users with no verified email;
// its button carries the email in router state (never the URL) to the
// REGISTRATION verify screen, and dismissing hides it for this mount.

const authState = vi.hoisted(() => ({ value: { status: 'authenticated', user: null } }))

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => authState.value,
}))

const UNVERIFIED = {
  email: 'new.user@example.com',
  emailVerifiedAt: null,
  roles: ['CUSTOMER'],
}

function VerifyProbe() {
  const location = useLocation()
  return (
    <div>
      {location.pathname}
      {location.search}:{location.state?.email ?? 'no-state'}
    </div>
  )
}

function renderBanner() {
  return render(
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route
          path="/app"
          element={
            <div>
              <EmailVerificationBanner />
              <div>Portal content</div>
            </div>
          }
        />
        <Route path="/auth/verify" element={<VerifyProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  authState.value = { status: 'authenticated', user: { ...UNVERIFIED } }
})

describe('EmailVerificationBanner', () => {
  it('renders for an authenticated unverified user and navigates to verify with state', () => {
    renderBanner()

    const message = screen.getByText(
      'Verify your email to book, pay and publish services.',
    )
    expect(message).toBeInTheDocument()
    expect(message.closest('[aria-live="polite"]')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }))

    expect(
      screen.getByText(
        '/auth/verify?purpose=REGISTRATION&channel=EMAIL:new.user@example.com',
      ),
    ).toBeInTheDocument()
  })

  it('renders nothing for a verified user', () => {
    authState.value = {
      status: 'authenticated',
      user: { ...UNVERIFIED, emailVerifiedAt: '2026-11-01T09:00:00Z' },
    }
    renderBanner()

    expect(
      screen.queryByText('Verify your email to book, pay and publish services.'),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Verify email' })).toBeNull()
  })

  it('renders nothing when signed out', () => {
    authState.value = { status: 'unauthenticated', user: null }
    renderBanner()

    expect(
      screen.queryByText('Verify your email to book, pay and publish services.'),
    ).not.toBeInTheDocument()
  })

  it('hides itself when dismissed (local state only)', () => {
    renderBanner()

    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss email verification reminder' }),
    )

    expect(
      screen.queryByText('Verify your email to book, pay and publish services.'),
    ).not.toBeInTheDocument()
  })
})
