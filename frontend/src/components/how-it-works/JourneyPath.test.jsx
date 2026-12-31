import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import JourneyPath, { JOURNEY_STEPS } from './JourneyPath'

const originalMatchMedia = window.matchMedia

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

describe('JourneyPath', () => {
  it('renders the four customer journey steps in order', () => {
    render(<JourneyPath />)

    const region = screen.getByRole('region', {
      name: 'From search to sign-off in four clear steps',
    })
    const items = within(region).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(within(region).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Find a service',
      'Choose a professional',
      'Book and pay into escrow',
      'Chat, track, and approve',
    ])
    expect(within(region).getByText('Search by trade and area')).toBeInTheDocument()
    expect(within(region).getByText('Real profiles and reviews')).toBeInTheDocument()
    expect(within(region).getByText('Mobile Money or card')).toBeInTheDocument()
    expect(within(region).getByText('Live tracking and support')).toBeInTheDocument()
    expect(JOURNEY_STEPS).toHaveLength(4)
  })

  it('shows all four steps as done when reduced motion is requested', () => {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    render(<JourneyPath />)

    const region = screen.getByRole('region', {
      name: 'From search to sign-off in four clear steps',
    })
    const items = within(region).getAllByRole('listitem')
    items.forEach((item) => expect(item).toHaveClass('is-done'))
    expect(screen.getByText('4 of 4')).toBeInTheDocument()
  })
})
