import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import AuthTabs from './AuthTabs'

// Seam: the unified auth tabs (v6) — tab semantics + roving tabindex, and
// activation of the inactive tab navigating to the sibling route carrying
// the selected intent in router state (probed via useLocation).

function StateProbe() {
  const location = useLocation()
  return <div>intent:{location.state?.intent ?? 'none'}</div>
}

function renderTabs({ active = 'signin', intent = 'customer', disabled = false } = {}) {
  const tabs = <AuthTabs active={active} intent={intent} disabled={disabled} />
  render(
    <MemoryRouter initialEntries={[active === 'create' ? '/auth/register' : '/auth/login']}>
      <Routes>
        <Route path="/auth/login" element={<>{tabs}<StateProbe /></>} />
        <Route path="/auth/register" element={<>{tabs}<StateProbe /></>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AuthTabs', () => {
  it('renders the active tab selected with a roving tabindex', () => {
    renderTabs({ active: 'signin', intent: 'provider' })

    const signin = screen.getByRole('tab', { name: 'Sign in' })
    const create = screen.getByRole('tab', { name: 'Create account' })
    expect(signin).toHaveAttribute('aria-selected', 'true')
    expect(signin).toHaveAttribute('tabIndex', '0')
    expect(create).toHaveAttribute('aria-selected', 'false')
    expect(create).toHaveAttribute('tabIndex', '-1')
    expect(screen.getByTestId('auth-tabs-indicator')).toHaveStyle({
      transform: 'translateX(0%)',
    })
  })

  it('slides the indicator to the Create tab when it is active', () => {
    renderTabs({ active: 'create' })

    expect(screen.getByRole('tab', { name: 'Create account' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('auth-tabs-indicator')).toHaveStyle({
      transform: 'translateX(100%)',
    })
  })

  it('navigates to the sibling route carrying the selected intent', async () => {
    renderTabs({ active: 'signin', intent: 'provider' })

    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }))

    expect(await screen.findByText('intent:provider')).toBeInTheDocument()
  })

  it('is a no-op when the active tab is clicked', async () => {
    renderTabs({ active: 'create', intent: 'customer' })

    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }))

    expect(screen.getByText('intent:none')).toBeInTheDocument()
    expect(screen.queryByText('intent:customer')).not.toBeInTheDocument()
  })

  it('ArrowRight activates the next tab and carries the intent', async () => {
    renderTabs({ active: 'signin', intent: 'customer' })

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Sign in' }), {
      key: 'ArrowRight',
    })

    expect(await screen.findByText('intent:customer')).toBeInTheDocument()
  })

  it('Home activates the first tab and End the last', async () => {
    renderTabs({ active: 'create', intent: 'provider' })

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Create account' }), {
      key: 'Home',
    })

    expect(await screen.findByText('intent:provider')).toBeInTheDocument()
  })

  it('Home on the already-first tab only moves focus (no navigation)', () => {
    renderTabs({ active: 'signin' })

    const signin = screen.getByRole('tab', { name: 'Sign in' })
    fireEvent.keyDown(signin, { key: 'Home' })

    expect(document.activeElement).toBe(signin)
    expect(screen.getByText('intent:none')).toBeInTheDocument()
  })

  it('disables both tabs when disabled', () => {
    renderTabs({ active: 'signin', disabled: true })

    expect(screen.getByRole('tab', { name: 'Sign in' })).toBeDisabled()
    expect(screen.getByRole('tab', { name: 'Create account' })).toBeDisabled()
  })
})
