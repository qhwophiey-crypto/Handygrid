/**
 * Role helpers (grill Q23 / Q18): `/users/me` is the identity source; the UI
 * gates by roles in v1, with hasPermission wired and ready for the day the
 * API returns permissions.
 *
 * @typedef {import('../../services/authService').AuthUser} AuthUser
 */

/** Portal home per role. */
export const ROLE_HOME = Object.freeze({
  CUSTOMER: '/app',
  PROVIDER: '/provider',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
})

/** Priority when a multi-role user needs one home (grill Q7: default CUSTOMER). */
const ROLE_PRIORITY = Object.freeze(['CUSTOMER', 'PROVIDER', 'ADMIN', 'SUPER_ADMIN'])

/**
 * @param {AuthUser | null | undefined} user
 * @returns {boolean}
 */
export function isAuthenticatedUser(user) {
  return Boolean(user && Array.isArray(user.roles) && user.roles.length > 0)
}

/**
 * Home route for the user's highest-priority role. Falls back to the customer
 * portal (every account has at least CUSTOMER per the schema's default).
 * @param {AuthUser | null | undefined} user
 * @returns {string}
 */
export function roleHome(user) {
  const roles = user?.roles ?? []
  const role = ROLE_PRIORITY.find((candidate) => roles.includes(candidate))
  return ROLE_HOME[role] ?? ROLE_HOME.CUSTOMER
}

/**
 * @param {AuthUser | null | undefined} user
 * @param {string} role
 * @returns {boolean}
 */
export function hasRole(user, role) {
  return Boolean(user?.roles?.includes(role))
}

/**
 * Wired but unused until the API returns permissions (grill Q18) — the
 * permission-gated screens flip on the day `/users/me` starts returning them.
 * @param {AuthUser | null | undefined} user
 * @param {string} permission
 * @returns {boolean}
 */
export function hasPermission(user, permission) {
  return Boolean(user?.permissions?.includes(permission))
}
