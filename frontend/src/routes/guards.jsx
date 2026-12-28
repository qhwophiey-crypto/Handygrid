import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import {
  hasPermission,
  hasRole,
  resolveLoginTarget,
} from '../features/auth/roles'
import SessionSplash from '../features/auth/SessionSplash'
import ErrorScreen from '../pages/errors/ErrorScreen'
import { getAdminToken } from '../services/adminAuthService'

/**
 * Route guards (ADR-012). Deny by default; UI gating is UX only — the server
 * is always the authority. Guards stash the attempted location as ?returnTo=
 * (sanitised: same-origin RELATIVE paths only, grill Q32) so login can send
 * the user back where they were going.
 */

/**
 * Keep only same-origin RELATIVE paths. Absolute URLs, protocol-relative
 * (//evil.com), backslash and encoded variants are dropped — no open
 * redirects, no token or code ever rides along (grill Q32).
 * @param {string | null | undefined} candidate
 * @returns {string | undefined}
 */
export function sanitiseReturnTo(candidate) {
  if (!candidate || typeof candidate !== 'string') return undefined
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return undefined
  if (candidate.startsWith('/\\') || candidate.startsWith('\\')) return undefined
  // Reject anything smuggling a scheme or an encoded protocol-relative form.
  if (/%2f%2f/i.test(candidate) || /:\/\//.test(candidate)) return undefined
  return candidate
}

/**
 * Shared redirect for signed-out visitors: to login, stashing the attempted
 * location as a sanitised ?returnTo. Used by every guard that implies
 * authentication (RequireAuth, RequireRole, RequirePermission).
 * @param {{ pathname: string, search: string }} location
 */
function redirectToLogin(location) {
  const params = new URLSearchParams()
  const target = sanitiseReturnTo(location.pathname + location.search)
  if (target) params.set('returnTo', target)
  const query = params.toString()
  return <Navigate to={`/auth/login${query ? `?${query}` : ''}`} replace />
}

/**
 * Shared redirect for signed out administrators: to the dedicated admin
 * sign in page, stashing the attempted admin location as a sanitised
 * ?returnTo so a successful sign in can resume there.
 * @param {{ pathname: string, search: string }} location
 */
function redirectToAdminLogin(location) {
  const params = new URLSearchParams()
  const target = sanitiseReturnTo(location.pathname + location.search)
  if (target) params.set('returnTo', target)
  const query = params.toString()
  return <Navigate to={`/admin/login${query ? `?${query}` : ''}`} replace />
}

/**
 * Requires a dedicated admin token for the admin portal. This replaces the
 * customer role guard on the /admin subtree: a customer session, even one
 * whose users table row carries an admin role, does not open the portal.
 * The backend remains the authority on every admin API call.
 * @param {object} props
 * @param {React.ReactNode} props.children
 */
export function AdminRequireAuth({ children }) {
  const location = useLocation()

  if (!getAdminToken()) return redirectToAdminLogin(location)
  return children
}

/**
 * Requires a signed-in user. While the boot restore settles, renders the
 * session splash (never a flash of the login form or protected content).
 */
export function RequireAuth({ children }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'restoring') return <SessionSplash />
  if (status !== 'authenticated' || !user) return redirectToLogin(location)
  return children
}

/**
 * For auth pages only (login, register, ...): a signed-in user goes to their
 * role home; during restore the splash shows so the form never flashes.
 */
export function GuestOnly({ children }) {
  const { status, user } = useAuth()

  if (status === 'restoring') return <SessionSplash />
  if (status === 'authenticated' && user) {
    return <Navigate to={resolveLoginTarget(user, undefined)} replace />
  }
  return children
}

/**
 * 403: the designed error screen (PR #3) — guards render it directly so the
 * same design serves route gating and the public /403 route.
 */
function Forbidden() {
  return <ErrorScreen status={403} />
}

/**
 * @param {object} props
 * @param {string | string[]} props.role One role or several (any-of).
 * @param {React.ReactNode} props.children
 */
export function RequireRole({ role, children }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'restoring') return <SessionSplash />
  if (status !== 'authenticated' || !user) return redirectToLogin(location)
  const roles = Array.isArray(role) ? role : [role]
  if (!roles.some((r) => hasRole(user, r))) {
    return <Forbidden />
  }
  return children
}

/**
 * Permission gate: wired now, unused until the API returns permissions
 * (grill Q18) — the screens flip on the day `/users/me` starts returning them.
 * @param {object} props
 * @param {string | string[]} props.permission One permission or several (any-of).
 * @param {React.ReactNode} props.children
 */
export function RequirePermission({ permission, children }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'restoring') return <SessionSplash />
  if (status !== 'authenticated' || !user) return redirectToLogin(location)
  const permissions = Array.isArray(permission) ? permission : [permission]
  if (!permissions.some((p) => hasPermission(user, p))) {
    return <Forbidden />
  }
  return children
}

/**
 * Account-status gate (flow: PENDING users finish verification first; blocked
 * states get their designed explanation screens, PR #3).
 * @param {object} props
 * @param {React.ReactNode} props.children
 */
export function RequireVerified({ children }) {
  const { user } = useAuth()
  const accountStatus = user?.accountStatus

  if (accountStatus === 'ACTIVE') return children
  if (accountStatus === 'PENDING') {
    return <Navigate to="/auth/verify" replace />
  }
  if (accountStatus) {
    return <Navigate to={`/auth/status/${accountStatus.toLowerCase()}`} replace />
  }
  return <Forbidden />
}
