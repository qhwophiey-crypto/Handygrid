import { describe, expect, it } from 'vitest'
import {
  ROLE_HOME,
  hasPermission,
  hasRole,
  isAuthenticatedUser,
  loginIntentFromReturnTo,
  resolveLoginTarget,
  roleHome,
} from './roles'

// Seam: the role helpers — home resolution priority (Q7/Q23), role and
// permission gates (Q18: permissions wired, unused until the API sends them).

const customerUser = { roles: ['CUSTOMER'], permissions: [] }
const multiRoleUser = { roles: ['CUSTOMER', 'PROVIDER'], permissions: [] }
const providerOnlyUser = { roles: ['PROVIDER'], permissions: [] }
const adminUser = { roles: ['ADMIN'], permissions: [] }
const superAdminUser = { roles: ['SUPER_ADMIN'], permissions: [] }

describe('roles', () => {
  it('sends a multi-role user to the customer home by default (Q7)', () => {
    expect(roleHome(multiRoleUser)).toBe('/app')
  })

  it('sends a provider-only user to the provider portal', () => {
    expect(roleHome(providerOnlyUser)).toBe('/provider')
  })

  it('never sends an admin-only user to the admin portal from public sign in', () => {
    // Dedicated admin sign in owns /admin. Public landing removes ADMIN and
    // SUPER_ADMIN from priority, so an ADMIN only users table account
    // falls back to the CUSTOMER home.
    expect(roleHome(adminUser)).toBe('/app')
  })

  it('sends a pure super-admin to the customer fallback on public sign in', () => {
    expect(roleHome(superAdminUser)).toBe('/app')
    // The map entry remains for portal linking (RoleSwitcher); it is only
    // the priority above that no longer lands public sign ins there.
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

describe('login intent (segmented Customer/Provider preselect)', () => {
  it('preselects Provider only from a /provider returnTo', () => {
    expect(loginIntentFromReturnTo('/provider')).toBe('provider')
    expect(loginIntentFromReturnTo('/provider/jobs?tab=open')).toBe('provider')
  })

  it('preselects Customer from /app and defaults to Customer otherwise', () => {
    expect(loginIntentFromReturnTo('/app')).toBe('customer')
    expect(loginIntentFromReturnTo('/app/bookings')).toBe('customer')
    expect(loginIntentFromReturnTo('/admin')).toBe('customer')
    expect(loginIntentFromReturnTo(null)).toBe('customer')
    expect(loginIntentFromReturnTo(undefined)).toBe('customer')
    expect(loginIntentFromReturnTo('https://evil.example/app')).toBe('customer')
  })
})

describe('resolveLoginTarget', () => {
  it('sends a single-role user to their portal when the intent matches', () => {
    expect(resolveLoginTarget(customerUser, 'customer', undefined)).toBe('/app')
    expect(resolveLoginTarget(providerOnlyUser, 'provider', undefined)).toBe('/provider')
  })

  it('falls back to roleHome on a single-role intent mismatch', () => {
    expect(resolveLoginTarget(providerOnlyUser, 'customer', undefined)).toBe('/provider')
    expect(resolveLoginTarget(customerUser, 'provider', undefined)).toBe('/app')
  })

  it('lets the intent win for a dual-role user', () => {
    expect(resolveLoginTarget(multiRoleUser, 'provider', undefined)).toBe('/provider')
    expect(resolveLoginTarget(multiRoleUser, 'customer', undefined)).toBe('/app')
  })

  it('lets a sanitised returnTo win over the intent', () => {
    expect(resolveLoginTarget(multiRoleUser, 'provider', '/app/bookings')).toBe('/app/bookings')
    expect(resolveLoginTarget(customerUser, 'customer', '/provider/jobs')).toBe('/provider/jobs')
  })

  it('sends admin-only users to /app on public sign in regardless of intent', () => {
    expect(resolveLoginTarget(adminUser, 'customer', undefined)).toBe('/app')
    expect(resolveLoginTarget(adminUser, 'provider', undefined)).toBe('/app')
    expect(resolveLoginTarget(superAdminUser, 'provider', undefined)).toBe('/app')
  })

  it('falls back to /app for a null user', () => {
    expect(resolveLoginTarget(null, 'provider', undefined)).toBe('/app')
    expect(resolveLoginTarget(null, 'customer', undefined)).toBe('/app')
    expect(resolveLoginTarget(undefined, undefined, undefined)).toBe('/app')
  })
})
