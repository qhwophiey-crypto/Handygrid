import { describe, expect, it } from 'vitest'
import {
  ROLE_HOME,
  hasPermission,
  hasRole,
  isAuthenticatedUser,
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

  it('sends admins to the admin portal', () => {
    expect(roleHome(adminUser)).toBe('/admin')
  })

  it('sends a pure super-admin to the admin portal, not the customer fallback', () => {
    expect(roleHome(superAdminUser)).toBe('/admin')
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
