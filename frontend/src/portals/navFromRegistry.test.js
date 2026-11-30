import { describe, expect, it } from 'vitest'
import { navFromRegistry, navTarget } from './navFromRegistry'

// Seam: registries are append-only data; both nav order and router children
// derive from THESE helpers, so the contract (order, immutability, targets)
// lives here, tested once for all three portals.

describe('navFromRegistry', () => {
  const entries = [
    { path: 'bookings', nav: { label: 'Bookings', order: 20 } },
    { path: '', nav: { label: 'Discover', order: 10 } },
    { path: 'inbox', nav: { label: 'Inbox', order: 30 } },
  ]

  it('renders in nav order regardless of append order', () => {
    expect(navFromRegistry(entries).map((e) => e.nav.label)).toEqual([
      'Discover',
      'Bookings',
      'Inbox',
    ])
  })

  it('never mutates the registry (append-only files stay in file order)', () => {
    navFromRegistry(entries)
    expect(entries.map((e) => e.nav.order)).toEqual([20, 10, 30])
  })

  it('falls back to label order when two entries share an order', () => {
    const tied = [
      { path: 'b', nav: { label: 'B', order: 10 } },
      { path: 'a', nav: { label: 'A', order: 10 } },
    ]
    expect(navFromRegistry(tied).map((e) => e.nav.label)).toEqual(['A', 'B'])
  })
})

describe('navTarget', () => {
  it('targets the portal home for an index entry', () => {
    expect(navTarget('/app', '')).toBe('/app')
  })

  it('joins child paths without doubling slashes', () => {
    expect(navTarget('/app', 'bookings')).toBe('/app/bookings')
  })
})
