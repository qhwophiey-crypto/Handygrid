import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import ProviderPortalLayout from './ProviderPortalLayout'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      firstName: 'Ama',
      lastName: 'Boateng',
      email: 'provider@handygrid.test',
      roles: ['CUSTOMER', 'PROVIDER'],
      providerVerificationStatus: 'PENDING',
    },
    logout: vi.fn(),
  }),
}))

vi.mock('../../context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}))

describe('ProviderPortalLayout & ProviderShell', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders grouped registry navigation and verification banner', () => {
    render(
      <MemoryRouter initialEntries={['/provider']}>
        <Routes>
          <Route path="/provider/*" element={<ProviderPortalLayout />}>
            <Route index element={<div>Provider home content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText(/Verification pending\./i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Bookings' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Services' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Earnings' })).toBeInTheDocument()
  })

  it('toggles desktop collapsible sidebar and mobile slide-out drawer', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/provider']}>
        <Routes>
          <Route path="/provider/*" element={<ProviderPortalLayout />}>
            <Route index element={<div>Provider home content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    const shell = container.querySelector('.hg-provider-shell')
    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar' })
    fireEvent.click(collapseBtn)
    expect(shell).toHaveClass('is-collapsed')
    expect(window.localStorage.getItem('hg_provider_sidebar_collapsed')).toBe('1')

    const menuBtn = screen.getByRole('button', { name: 'Open navigation' })
    fireEvent.click(menuBtn)
    const sidebar = container.querySelector('#provider-sidebar')
    expect(sidebar).toHaveClass('is-drawer-open')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(sidebar).not.toHaveClass('is-drawer-open')
  })
})
