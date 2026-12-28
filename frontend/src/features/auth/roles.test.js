import { beforeEach, describe, expect, it } from 'vitest'
import {
  ROLE_HOME,
  getLastPortal,
  hasPermission,
  hasRole,
  isAuthenticatedUser,
  rememberLastPortal,
  resolveLoginTarget,
  roleHome,
} from './roles'

// Seam: role helpers control public sign-in landing. Sign in no longer asks
// the visitor to pick Customer or Provider: the account roles decide, a
// sanitised returnTo still wins, and dual-role users return to the last
// portal remembered on this device.

const customerUser = { roles: ['CUSTOMER'], permissions: [] }
const multiRoleUser = { roles: ['CUSTOMER', 'PROVIDER'], permissions: [] }
const providerOnlyUser = { roles: ['PROVIDER'], permissions: [] }
const adminUser = { roles: ['ADMIN'], permissions: [] }
const superAdminUser = { roles: ['SUPER_ADMIN'], permissions: [] }

beforeEach(() => {
  localStorage.clear()
})

describe('roles', () => {
  it('sends a multi-role user to the customer home by default', () => {
    expect(roleHome(multiRoleUser)).toBe('/app')
  })

  it('sends a provider-only user to the provider portal', () => {
    expect(roleHome(providerOnlyUser)).toBe('/provider')
  })

  it('never sends an admin-only user to the admin portal from public sign in', () => {
    expect(roleHome(adminUser)).toBe('/app')
  })

  it('sends a pure super-admin to the customer fallback on public sign in', () => {
    expect(roleHome(superAdminUser)).toBe('/app')
    expect(ROLE_HOME.SUPER_ADMIN).toBe('/admin')
  })

  it('falls back to the customer home for unknown or missing roles', () => {
    expect(roleHome({ roles: [] })).toBe('/app')
    expect(roleHome(null)).toBe('/app')
  })

  it('exposes the role home map frozen', () => {
    expect(Object.isFrozen(ROLE_HOME)).toBe(true)
    expect(ROLE_HOME.CUSTOMER).toBe('/app')
  })

  it('checks roles and permissions', () => {
    expect(hasRole(customerUser, 'CUSTOMER')).toBe(true)
    expect(hasRole(customerUser, 'ADMIN')).toBe(false)
    expect(hasRole(null, 'CUSTOMER')).toBe(false)

    expect(hasPermission({ roles: [], permissions: ['users.read.all'] }, 'users.read.all')).toBe(true)
    expect(hasPermission(customerUser, 'users.read.all')).toBe(false)
  })

  it('recognises users by the presence of roles', () => {
    expect(isAuthenticatedUser(customerUser)).toBe(true)
    expect(isAuthenticatedUser({ roles: [] })).toBe(false)
    expect(isAuthenticatedUser(null)).toBe(false)
  })
})

describe('rememberLastPortal', () => {
  it('remembers the customer or provider portal from a destination path', () => {
    rememberLastPortal('/provider')
    expect(getLastPortal()).toBe('provider')
    rememberLastPortal('/app/bookings')
    expect(getLastPortal()).toBe('customer')
  })

  it('ignores destinations outside the customer and provider portals', () => {
    rememberLastPortal('/admin')
    expect(getLastPortal()).toBeNull()
    rememberLastPortal('/auth/login')
    expect(getLastPortal()).toBeNull()
    rememberLastPortal(null)
    expect(getLastPortal()).toBeNull()
  })

  it('tolerates unavailable storage', () => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(getLastPortal()).toBeNull()
    } finally {
      Storage.prototype.getItem = original
    }
  })
})

describe('resolveLoginTarget', () => {
  it('sends single-role users to their own portal', () => {
    expect(resolveLoginTarget(customerUser, undefined)).toBe('/app')
    expect(resolveLoginTarget(providerOnlyUser, undefined)).toBe('/provider')
  })

  it('lets a sanitised returnTo win over the role home', () => {
    expect(resolveLoginTarget(multiRoleUser, '/app/bookings')).toBe('/app/bookings')
    expect(resolveLoginTarget(customerUser, '/provider/jobs')).toBe('/provider/jobs')
  })

  it('sends dual-role users to their remembered portal', () => {
    localStorage.setItem('hg_last_portal', 'provider')
    expect(resolveLoginTarget(multiRoleUser, undefined)).toBe('/provider')
    localStorage.setItem('hg_last_portal', 'customer')
    expect(resolveLoginTarget(multiRoleUser, undefined)).toBe('/app')
  })

  it('falls back to the customer dashboard when the remembered role is not held', () => {
    localStorage.setItem('hg_last_portal', 'provider')
    expect(resolveLoginTarget(customerUser, undefined)).toBe('/app')
    localStorage.setItem('hg_last_portal', 'customer')
    expect(resolveLoginTarget(providerOnlyUser, undefined)).toBe('/provider')
  })

  it('sends admin-only users to /app on public sign in', () => {
    expect(resolveLoginTarget(adminUser, undefined)).toBe('/app')
    expect(resolveLoginTarget(superAdminUser, undefined)).toBe('/app')
  })

  it('falls back to /app for a null user', () => {
    expect(resolveLoginTarget(null, undefined)).toBe('/app')
    expect(resolveLoginTarget(undefined, undefined)).toBe('/app')
  })
})
