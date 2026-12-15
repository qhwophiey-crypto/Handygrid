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

/** Login intent (the segmented Customer/Provider choice) → its role. */
const INTENT_ROLE = Object.freeze({
  customer: 'CUSTOMER',
  provider: 'PROVIDER',
})

/**
 * Preselect the login intent from an already-sanitised returnTo: a provider
 * deep link preselects Provider, an app deep link preselects Customer, and
 * everything else (including no returnTo) defaults to Customer.
 * @param {string | null | undefined} returnTo Sanitised returnTo (see guards).
 * @returns {'customer' | 'provider'}
 */
export function loginIntentFromReturnTo(returnTo) {
  if (typeof returnTo === 'string') {
    if (returnTo.startsWith('/provider')) return 'provider'
    if (returnTo.startsWith('/app')) return 'customer'
  }
  return 'customer'
}

/**
 * Where an ACTIVE login lands (pure; PENDING/challenge paths never call it):
 *   1. a present (sanitised) returnTo always wins;
 *   2. otherwise the chosen intent's portal when the user actually holds
 *      that role (CUSTOMER → /app, PROVIDER → /provider);
 *   3. otherwise roleHome(user) — single-role mismatch, admin-only users
 *      (who fall back to CUSTOMER /app on public sign in), and a null user
 *      (→ /app) all fall through to it.
 * @param {AuthUser | null | undefined} user
 * @param {string | null | undefined} intent 'customer' | 'provider' (roles accepted too)
 * @param {string | null | undefined} returnTo Sanitised returnTo (see guards).
 * @returns {string}
 */
export function resolveLoginTarget(user, intent, returnTo) {
  if (returnTo) return returnTo
  const intentRole = INTENT_ROLE[String(intent ?? '').trim().toLowerCase()]
  if (intentRole && hasRole(user, intentRole)) return ROLE_HOME[intentRole]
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
