import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/authService'
import { setupAuthRefresh } from '../services/authRefresh'
import { announceLogout, subscribeToLogout } from '../services/authChannel'
import {
  clearToken,
  getToken,
  isTokenStale,
  setToken,
} from '../features/auth/tokenStore'

/**
 * @typedef {'restoring' | 'authenticated' | 'unauthenticated'} AuthStatus
 *
 * @typedef {object} AuthContextValue
 * @property {AuthStatus} status
 * @property {import('../services/authService').AuthUser | null} user
 *   Identity source: always the last GET /users/me (grill Q23).
 * @property {boolean} sessionEnded True after a forced logout (remote-tab
 *   logout or a failed refresh): login shows the neutral session-ended note.
 *   A fresh visitor (boot restore found no cookie) stays false.
 * @property {(identifier: string, password: string) => Promise<{ challenged: boolean, user?: import('../services/authService').AuthUser, channel?: string }>}
 *   login Sets the token + user on a 200; returns the user for the screen's
 *   account-status routing. A 202 challenge returns `{ challenged: true }`
 *   with no session (modelled branch). Rejects with the normalised ApiError
 *   (e.g. INVALID_CREDENTIALS) for the screen to display.
 * @property {(data: { accessToken: string, user: import('../services/authService').AuthUser }) => void}
 *   acceptSession Adopts a session returned outside the login form (e.g. the
 *   registration verification response) into memory and context.
 * @property {() => Promise<void>} logout Also announces the logout to every
 *   other tab (grill Q31).
 * @property {() => Promise<void>} refreshSession Force a refresh + re-fetch.
 * @property {() => Promise<void>} reloadUser Re-fetch GET /users/me only
 *   (PR #8): account mutations (names, photo, email/phone change) update the
 *   identity in place — no token round-trip.
 */

/** @type {React.Context<AuthContextValue | null>} */
const AuthContext = createContext(null)

/**
 * Boot restore (flow 5): always try the cookie refresh on mount; hydrate the
 * user from GET /users/me. While that settles, status is 'restoring' — guards
 * render the splash so neither a login form nor protected content flashes.
 * Also implements the hybrid refresh (grill Q15): single-flight 401 refresh
 * (registered via setupAuthRefresh) + refresh-on-focus when the token is
 * older than half its lifetime.
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState('restoring')
  const [user, setUser] = useState(null)
  const [sessionEnded, setSessionEnded] = useState(false)

  const sessionExpired = useCallback(() => {
    clearToken()
    setUser(null)
    setStatus('unauthenticated')
    // Login shows the neutral session-ended note when a guard bounces the
    // visitor there (remote-tab logout or a failed refresh, flows 2 and 5).
    setSessionEnded(true)
  }, [])

  const login = useCallback(async (identifier, password) => {
    const { status: httpStatus, data } = await authService.login(identifier, password)
    // 202 challenge branch (grill Q20): modelled, not in the v1 UI — the
    // caller shows a clear message and no session is created.
    if (httpStatus === 202 || !data.accessToken) {
      return { challenged: true, channel: data.challenge?.channel }
    }
    setToken(data.accessToken)
    setUser(data.user)
    setStatus('authenticated')
    setSessionEnded(false)
    return { challenged: false, user: data.user }
  }, [])

  const acceptSession = useCallback((data) => {
    if (!data?.accessToken || !data?.user) return false
    setToken(data.accessToken)
    setUser(data.user)
    setStatus('authenticated')
    setSessionEnded(false)
    return true
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // A failed server-side revoke must never block the local sign-out.
    } finally {
      clearToken()
      setUser(null)
      setStatus('unauthenticated')
      // The route guard redirects to login with ?returnTo; the login screen
      // shows the neutral session-ended note from this flag (flow 2).
      setSessionEnded(true)
      // Other tabs sign out too (grill Q31 / flow 2). The query cache and any
      // realtime hooks clear with the portal shells (PR #7/#8) — nothing to
      // tear down yet.
      announceLogout()
    }
  }, [])

  const reloadUser = useCallback(async () => {
    const me = await authService.fetchMe()
    setUser(me)
  }, [])

  const refreshSession = useCallback(async () => {
    const { accessToken } = await authService.refresh()
    setToken(accessToken)
    const me = await authService.fetchMe()
    setUser(me)
    setStatus('authenticated')
  }, [])

  // Boot restore. setupAuthRefresh runs first so the 401 handler is live
  // before any request fires; it is idempotent across remounts.
  useEffect(() => {
    let cancelled = false
    setupAuthRefresh({ onSessionExpired: sessionExpired })

    ;(async () => {
      try {
        const { accessToken } = await authService.refresh()
        setToken(accessToken)
        const me = await authService.fetchMe()
        if (!cancelled) {
          setUser(me)
          setStatus('authenticated')
        }
      } catch {
        clearToken()
        if (!cancelled) {
          setUser(null)
          setStatus('unauthenticated')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [sessionExpired])

  // A logout in ANY other tab ends this tab's session too (grill Q31). The
  // local tab never receives its own announcement (see services/authChannel).
  useEffect(() => subscribeToLogout(sessionExpired), [sessionExpired])

  // Refresh when a focused tab holds a stale token (older than half its TTL).
  useEffect(() => {
    if (status !== 'authenticated') return undefined

    function onFocus() {
      if (document.visibilityState === 'hidden') return
      if (!getToken() || !isTokenStale()) return
      void refreshSession()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [status, refreshSession])

  const value = useMemo(
    () => ({ status, user, sessionEnded, login, acceptSession, logout, refreshSession, reloadUser }),
    [status, user, sessionEnded, login, acceptSession, logout, refreshSession, reloadUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * @returns {AuthContextValue}
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
