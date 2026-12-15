import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  clearAdminSession,
  fetchAdminMe,
  getAdminToken,
  getStoredAdmin,
  logoutAdmin,
} from '../services/adminAuthService'

/**
 * Administrator session context for the admin portal subtree only. The
 * customer AuthProvider is untouched and unrelated: this context reads the
 * dedicated admin token and profile stored by adminAuthService, refreshes
 * the profile once on mount, and ends the admin session on a 401.
 *
 * @typedef {object} AdminAuthContextValue
 * @property {'restoring' | 'authenticated' | 'unauthenticated'} status
 * @property {import('../services/adminAuthService').AdminProfile | null} admin
 * @property {import('../services/adminAuthService').AdminProfile | null} user
 *   Alias of admin, so admin pages can keep reading the signed in identity
 *   as `user` while they move off the customer auth context.
 * @property {() => Promise<void>} logout Signs out through the admin endpoint
 *   (best effort), clears the stored admin session, then navigates to the
 *   admin sign in page.
 * @property {() => Promise<void>} refreshAdmin Re-fetches the admin profile.
 */

/** @type {React.Context<AdminAuthContextValue | null>} */
const AdminAuthContext = createContext(null)

/**
 * @param {{ pathname: string, search: string }} location
 * @returns {string} A safe same origin return target for the sign in page.
 */
function adminReturnTo(location) {
  const target = `${location.pathname}${location.search}`
  if (
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.startsWith('/admin/login')
  ) {
    return target
  }
  return '/admin'
}

/**
 * Admin session provider. Mounted by AdminPortalLayout around AdminShell,
 * which keeps it inside the admin subtree and inside the router.
 * @param {{ children: React.ReactNode }} props
 */
export function AdminAuthProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [admin, setAdmin] = useState(() => getStoredAdmin())
  const [status, setStatus] = useState(() =>
    getAdminToken() ? 'restoring' : 'unauthenticated',
  )

  const clearSession = useCallback(() => {
    clearAdminSession()
    setAdmin(null)
    setStatus('unauthenticated')
  }, [])

  const refreshAdmin = useCallback(async () => {
    const me = await fetchAdminMe()
    setAdmin(me)
    setStatus('authenticated')
    return me
  }, [])

  const logout = useCallback(async () => {
    await logoutAdmin()
    setAdmin(null)
    setStatus('unauthenticated')
    navigate('/admin/login', { replace: true })
  }, [navigate])

  // Populate the profile from the backend once on mount. A 401 means the
  // stored admin token is gone or expired: clear it and go to sign in with
  // the attempted admin path as the return target. Other failures keep the
  // stored profile so a network blip does not blank the portal shell.
  useEffect(() => {
    if (!getAdminToken()) {
      setStatus('unauthenticated')
      return undefined
    }
    let cancelled = false
    ;(async () => {
      try {
        const me = await fetchAdminMe()
        if (!cancelled) {
          setAdmin(me)
          setStatus('authenticated')
        }
      } catch (error) {
        if (cancelled) return
        if (error?.status === 401) {
          clearSession()
          const returnTo = adminReturnTo(location)
          navigate(
            `/admin/login?returnTo=${encodeURIComponent(returnTo)}`,
            { replace: true },
          )
        } else {
          setStatus('authenticated')
        }
      }
    })()
    return () => {
      cancelled = true
    }
    // Mount only: later navigations keep the profile already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = useMemo(
    () => ({ status, admin, user: admin, logout, refreshAdmin }),
    [status, admin, logout, refreshAdmin],
  )

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}

/**
 * Read the admin session. Inside the admin portal this is the provider
 * value. Outside it (an isolated admin page render), fall back to the
 * stored admin profile so the page still shows the signed in administrator
 * instead of crashing.
 * @returns {AdminAuthContextValue}
 */
export function useAdminAuth() {
  const context = useContext(AdminAuthContext)
  if (context) return context
  const storedAdmin = getStoredAdmin()
  return {
    status: getAdminToken() ? 'authenticated' : 'unauthenticated',
    admin: storedAdmin,
    user: storedAdmin,
    logout: async () => {
      await logoutAdmin()
      if (typeof window !== 'undefined') {
        window.location.assign('/admin/login')
      }
    },
    refreshAdmin: fetchAdminMe,
  }
}
