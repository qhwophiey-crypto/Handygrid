import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import Status from './Status'

// Seam: the account-status screens (route map) — plain-language status, one
// primary action, honest recovery paths; unknown states are a 404, not a lie.

function renderStatus(state) {
  render(
    <MemoryRouter initialEntries={[`/auth/status/${state}`]}>
      <Routes>
        <Route path="/auth/status/:state" element={<Status />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Status screens', () => {
  it('explains a suspended account with a support action', () => {
    renderStatus('suspended')

    expect(screen.getByRole('heading', { name: 'Your account is paused' })).toBeInTheDocument()
    expect(screen.getByText(/paused this account to keep the grid safe/i)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Contact support' }),
    ).toHaveAttribute('href', 'mailto:support@handygrid.gh')
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
  })

  it('routes a pending account toward verification', () => {
    renderStatus('pending')

    expect(
      screen.getByRole('heading', { name: 'One more step to go. Verify your email.' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continue to verification' }),
    ).toHaveAttribute('href', '/auth/verify?purpose=REGISTRATION')
  })

  it('explains banned and deactivated accounts without a recovery lie', () => {
    renderStatus('banned')
    expect(screen.getByRole('heading', { name: 'This account is closed' })).toBeInTheDocument()

    renderStatus('deactivated')
    expect(
      screen.getByRole('heading', { name: 'This account is switched off' }),
    ).toBeInTheDocument()
  })

  it('answers an unknown state with the 404 copy', () => {
    renderStatus('vacation')

    expect(screen.getByRole('heading', { name: /We could not find that page/i })).toBeInTheDocument()
  })
})
