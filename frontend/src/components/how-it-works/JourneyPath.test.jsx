import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import JourneyPath, { JOURNEY_STEPS } from './JourneyPath'

const originalMatchMedia = window.matchMedia
const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect

afterEach(() => {
  window.matchMedia = originalMatchMedia
  Element.prototype.getBoundingClientRect = originalGetBoundingClientRect
})

function stubBelowFold() {
  Element.prototype.getBoundingClientRect = vi.fn(() => ({
    top: 2000,
    bottom: 3000,
    left: 0,
    right: 0,
    width: 0,
    height: 1000,
    x: 0,
    y: 2000,
    toJSON() {},
  }))
}

function stubReducedMotion(matches) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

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

  it('keeps progress at zero while the section is below the fold', () => {
    stubBelowFold()
    stubReducedMotion(false)

    render(<JourneyPath />)

    const region = screen.getByRole('region', {
      name: 'From search to sign-off in four clear steps',
    })
    const items = within(region).getAllByRole('listitem')
    expect(screen.getByText('0 of 4')).toBeInTheDocument()
    expect(items[0]).toHaveClass('is-active')
    items.forEach((item) => expect(item).not.toHaveClass('is-done'))
  })

  it('shows all four steps as done when reduced motion is requested', () => {
    stubBelowFold()
    stubReducedMotion(true)

    render(<JourneyPath />)

    const region = screen.getByRole('region', {
      name: 'From search to sign-off in four clear steps',
    })
    const items = within(region).getAllByRole('listitem')
    items.forEach((item) => expect(item).toHaveClass('is-done'))
    expect(screen.getByText('4 of 4')).toBeInTheDocument()
  })
})
