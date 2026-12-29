import { describe, expect, it } from 'vitest'
import { portalEntries as customerEntries } from './customerRoutes'
import { portalEntries as providerEntries } from './providerRoutes'
import { portalEntries as adminEntries } from './adminRoutes'

/**
 * The append-only contract (route map): every portal registry keeps the
 * frozen entry shape, unique paths/labels/orders, and exactly one index
 * entry. Future PRs APPEND entries — this suite keeps the format honest
 * while they do.
 */

const REGISTRIES = [
  ['customer', customerEntries, 8],
  ['provider', providerEntries, 11],
  ['admin', adminEntries, 10],
]

describe.each(REGISTRIES)('%s registry', (_name, entries, expectedCount) => {
  it('seeds the route map condensed list + owned additions', () => {
    // Customer: the condensed five + profile-setup (route-only, PR #8) + tracking + payments/callback.
    // Provider: the condensed nine + tracking + notifications.
    expect(entries).toHaveLength(expectedCount)
  })

  it('keeps the frozen entry shape: { path, nav: { label, order } | null, lazy }', () => {
    for (const entry of entries) {
      expect(typeof entry.path).toBe('string')
      // nav: null = a real route that is never in the nav (the wizard).
      if (entry.nav !== null) {
        expect(typeof entry.nav.label).toBe('string')
        expect(typeof entry.nav.order).toBe('number')
      }
      expect(typeof entry.lazy).toBe('function')
    }
  })

  it('has exactly one index entry (the portal home)', () => {
    expect(entries.filter((entry) => entry.path === '')).toHaveLength(1)
  })

  it('keeps paths, labels and orders unique (nav derives from all three)', () => {
    const paths = entries.map((e) => e.path)
    const labels = entries.filter((e) => e.nav).map((e) => e.nav.label)
    const orders = entries.filter((e) => e.nav).map((e) => e.nav.order)
    expect(new Set(paths).size).toBe(paths.length)
    expect(new Set(labels).size).toBe(labels.length)
    expect(new Set(orders).size).toBe(orders.length)
  })

  it('carries a sub-registry as children with the same entry shape', () => {
    for (const entry of entries) {
      if (!entry.children) continue
      expect(Array.isArray(entry.children)).toBe(true)
      for (const child of entry.children) {
        expect(typeof child.path).toBe('string')
        if (child.nav !== null) {
          expect(typeof child.nav.label).toBe('string')
          expect(typeof child.nav.order).toBe('number')
        }
        expect(typeof child.lazy).toBe('function')
      }
    }
  })
})
