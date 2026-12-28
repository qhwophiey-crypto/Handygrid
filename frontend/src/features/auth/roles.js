/**
 * Role helpers (grill Q23 / Q18): `/users/me` is the identity source; the UI
 * gates by roles in v1, with hasPermission wired and ready for the day the
 * API returns permissions.
 *
 * @typedef {import('../../services/authService').AuthUser} AuthUser
 */

/** Portal home per role. Admin entries remain for portal linking only. */
export const ROLE_HOME = Object.freeze({
  CUSTOMER: '/app',
  PROVIDER: '/provider',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
})

/** Device-local memory of the last customer/provider dashboard used. */
export const LAST_PORTAL_KEY = 'hg_last_portal'

/**
 * Priority for PUBLIC (customer) sign in landing only. Administrators are
 * deliberately absent: the public sign in page never lands anyone in the
 * admin portal, because admins sign in on the dedicated admin page with a
 * separate token. An ADMIN only users table account therefore falls back
 * to the CUSTOMER home (/app) here.
 */
const ROLE_PRIORITY = Object.freeze(['CUSTOMER', 'PROVIDER'])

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
 * Read the remembered customer/provider portal, if any.
 * @returns {'customer' | 'provider' | null}
 */
export function getLastPortal() {
  try {
    const value = window.localStorage.getItem(LAST_PORTAL_KEY)
    return value === 'provider' || value === 'customer' ? value : null
  } catch {
    return null
  }
}

/**
 * Remember which dashboard the user landed in or switched to. Destinations
 * outside /app and /provider (auth pages, admin) are ignored.
 * @param {string | null | undefined} destination
 */
export function rememberLastPortal(destination) {
  if (typeof destination !== 'string') return
  let portal = null
  if (destination === '/provider' || destination.startsWith('/provider/')) {
    portal = 'provider'
  } else if (destination === '/app' || destination.startsWith('/app/')) {
    portal = 'customer'
  }
  if (!portal) return
  try {
    window.localStorage.setItem(LAST_PORTAL_KEY, portal)
  } catch {
    // Storage unavailable (private mode): the preference simply is not kept.
  }
}

/**
 * Where a verified sign in (or auto sign in after verification) lands:
 *   1. a present (sanitised) returnTo always wins;
 *   2. a dual-role account returns to its remembered portal when that role
 *      is still held (localStorage, surviving logout);
 *   3. otherwise roleHome(user) — single-role accounts go to their own
 *      portal, admin-only and null users fall back to /app.
 * @param {AuthUser | null | undefined} user
 * @param {string | null | undefined} returnTo Sanitised returnTo (see guards).
 * @param {'customer' | 'provider' | null} [preferredPortal]
 * @returns {string}
 */
export function resolveLoginTarget(user, returnTo, preferredPortal = getLastPortal()) {
  if (returnTo) return returnTo
  const dualRole = hasRole(user, 'CUSTOMER') && hasRole(user, 'PROVIDER')
  if (dualRole && preferredPortal === 'provider') return ROLE_HOME.PROVIDER
  if (dualRole && preferredPortal === 'customer') return ROLE_HOME.CUSTOMER
  return roleHome(user)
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
