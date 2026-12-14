import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AuthProvider } from '../../context/AuthContext'
import RoleSwitcher from './RoleSwitcher'

// Seam: the switcher shows ONLY portals the user has and is NOT in — hiding
// is UX, guards stay the authority (flow 1: "Shell + role switcher").

function renderSwitcher(roles, currentBasePath) {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <RoleSwitcher roles={roles} currentBasePath={currentBasePath} />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('RoleSwitcher', () => {
  it('renders nothing for a single-role user (nothing to switch to)', () => {
    const { container } = renderSwitcher(['CUSTOMER'], '/app')
    expect(container).toBeEmptyDOMElement()
  })

  it('offers the other portal for a dual-role user, omitting the current one', () => {
    renderSwitcher(['CUSTOMER', 'PROVIDER'], '/app')

    const switchToProvider = screen.getByTestId('switch-to-provider')
    expect(switchToProvider).toHaveTextContent('Switch to your Provider dashboard')
    expect(switchToProvider).toHaveAttribute('href', '/provider')
    expect(screen.queryByTestId('switch-to-customer')).not.toBeInTheDocument()
  })

  it('offers the admin console to an admin user', () => {
    renderSwitcher(['ADMIN'], '/app')

    expect(screen.getByTestId('switch-to-admin')).toHaveAttribute('href', '/admin')
  })

  it('from the admin console offers the customer dashboard', () => {
    renderSwitcher(['ADMIN', 'CUSTOMER'], '/admin')

    expect(screen.getByTestId('switch-to-customer')).toHaveAttribute('href', '/app')
  })
})
