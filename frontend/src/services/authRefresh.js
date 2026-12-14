import { apiClient, setUnauthorizedHandler } from './apiClient'
import { authService } from './authService'
import { clearToken, getToken, setToken } from '../features/auth/tokenStore'

/**
 * Single-flight refresh (ADR-011, grill Q15): when any request gets a 401,
 * refresh ONCE and retry the original request once. Concurrent 401s all await
 * the same in-flight refresh promise (no thundering herd, no token races).
 * If the refresh itself fails, the session ends: token cleared, the
 * onSessionExpired callback fires (the auth context logs out with a neutral
 * message), and the original request rejects with its normalised 401.
 *
 * The request interceptor attaches the in-memory access token as a Bearer
 * header on every call.
 */

let attached = false
let refreshInFlight = null

/**
 * Refresh once, deduplicating concurrent callers.
 * @returns {Promise<string>} The new access token.
 */
function refreshOnce() {
  if (!refreshInFlight) {
    refreshInFlight = authService
      .refresh()
      .then(({ accessToken }) => {
        setToken(accessToken)
        return accessToken
      })
      .catch((error) => {
        clearToken()
        throw error
      })
      .finally(() => {
        refreshInFlight = null
      })
  }
  return refreshInFlight
}

/**
 * Wire the auth layer into the API client. Idempotent (safe under React
 * remounts); called by the AuthProvider before any request fires.
 * @param {{ onSessionExpired: () => void }} options
 */
export function setupAuthRefresh({ onSessionExpired }) {
  const handleExpired = () => {
    clearToken()
    onSessionExpired()
  }

  // Offer 401s a single refresh + retry; runs inside apiClient's interceptor
  // before error normalisation (see services/apiClient.js).
  setUnauthorizedHandler(async (error) => {
    try {
      await refreshOnce()
    } catch {
      handleExpired()
      return null // the original 401 normalises below
    }
    error.config.hgRetried = true // retry exactly once
    try {
      return await apiClient.request(error.config)
    } catch {
      return null // the retried failure normalises below
    }
  })

  if (attached) return
  attached = true

  // Attach the in-memory access token to every outgoing request.
  apiClient.interceptors.request.use((config) => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })
}
