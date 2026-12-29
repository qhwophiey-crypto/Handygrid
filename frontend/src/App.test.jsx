import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RouterProvider } from 'react-router'
import { router } from './routes'

// App smoke: the router boots and renders the showcase (this also exercises
// the react-router v8 import surface in jsdom — ADR-001's post-install check).
describe('App', () => {
  it('renders the foundation showcase at /dev/foundation', async () => {
    render(<RouterProvider router={router} />)
    await router.navigate('/dev/foundation')

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'The foundation' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Colour: semantic tokens' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Type: Fraunces and Inter' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Buttons and states' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Form primitives' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Session states (PR #2)' })).toBeInTheDocument()
  })
})
