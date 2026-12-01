import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import AccountMenu from './AccountMenu'

// Seam: the account menu (ui-spec §2 shells: content → account menu). It
// carries the identity, the role switcher, and sign-out — and reads the
// signed-in user through the real auth context (boot restore against the
// mock /users/me), so the identity it shows is the identity the app has.

function renderMenu(currentBasePath = '/app') {
  render(
    <MemoryRouter>
      <AuthProvider>
        <AccountMenu currentBasePath={currentBasePath} />
      </AuthProvider>
    </MemoryRouter>,
  )
}

/** Pin the mock session AND its identity before the provider boots. */
function signInAs(email) {
  window.localStorage.setItem('hg_mock_user', email)
  setMockSession(true)
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => setMockSession(false))
afterEach(() => {
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('AccountMenu', () => {
  it('shows the signed-in identity and signs out', async () => {
    signInAs('demo@handygrid.test')
    renderMenu()

    // The menu renders once boot restore resolves the user.
    const toggle = await screen.findByRole('button', { name: /Kofi Mensah/ })
    fireEvent.click(toggle)
    expect(await screen.findByTestId('account-menu')).toBeInTheDocument()
    // The name rides the toggle AND the menu header.
    expect(screen.getAllByText('Kofi Mensah').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('demo@handygrid.test')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('sign-out'))
    // Sign-out ends the session: the menu (and the user) are gone.
    await waitFor(() =>
      expect(screen.queryByTestId('account-menu')).not.toBeInTheDocument(),
    )
    expect(window.localStorage.getItem('hg_mock_session')).not.toBe('1')
  })

  it('marks a SUPER_ADMIN with the elevated badge, not others', async () => {
    signInAs('superadmin@handygrid.test')
    renderMenu()

    // The badge rides the toggle itself — visible without opening.
    expect(await screen.findByTestId('elevated-badge')).toHaveTextContent(
      'super admin',
    )
  })

  it('stays plain for an ADMIN (no elevated badge)', async () => {
    signInAs('admin@handygrid.test')
    renderMenu()

    await screen.findByRole('button', { name: /Kwabena Asante/ })
    expect(screen.queryByTestId('elevated-badge')).not.toBeInTheDocument()
  })

  it('carries the role switcher for a dual-role user', async () => {
    signInAs('provider@handygrid.test')
    renderMenu('/app')

    fireEvent.click(await screen.findByRole('button', { name: /Ama Boateng/ }))
    const switchLink = await screen.findByTestId('switch-to-provider')
    expect(switchLink).toHaveAttribute('href', '/provider')
  })
})
