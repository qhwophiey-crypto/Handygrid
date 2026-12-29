import { adminApiClient } from './adminAuthService'

/**
 * Real admin-account API (backend AdminAccountController, SUPER_ADMIN only).
 * Uses the dedicated admin API client so it never sends the customer access
 * token and never goes through the customer refresh flow.
 */

/**
 * Existing administrator accounts.
 * @returns {Promise<Array<{ id: string, email: string, firstName: string, lastName: string, role: string }>>}
 */
export async function fetchAdminProfiles() {
  const { data } = await adminApiClient.get('/admin/accounts')
  return Array.isArray(data?.admins) ? data.admins : []
}

/**
 * Create a new administrator account (ACTIVE and verified immediately).
 * @param {{ firstName: string, lastName: string, email: string, password: string, role: 'ADMIN' | 'SUPER_ADMIN' }} payload
 * @returns {Promise<{ id: string, email: string, firstName: string, lastName: string, role: string }>}
 */
export async function createAdminProfile(payload) {
  const { data } = await adminApiClient.post('/admin/accounts', payload)
  return data
}
