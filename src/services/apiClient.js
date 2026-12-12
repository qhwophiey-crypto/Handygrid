import axios from 'axios'
import { config } from '../app/config'
import { normaliseApiError } from '../utils/errors'

/**
 * The single API client (ADR-006). Every call site uses this instance; no
 * direct fetch/axios anywhere else. The auth layer's refresh interceptor is
 * registered on this same instance (PR #2, ADR-011).
 *
 * - baseURL from VITE_API_BASE_URL (dev proxy: /api/v1 -> localhost:8080)
 * - X-Requested-With header on every call (grill Q16 CSRF belt-and-braces)
 * - 15s timeout
 * - Cancellation: pass `{ signal: controller.signal }` per call
 * - All failures reject with the normalised frozen ApiError
 * - 401s are offered to the auth layer's handler (setUnauthorizedHandler)
 *   before normalisation — that's where single-flight refresh + retry lives
 *
 * @type {import('axios').AxiosInstance}
 */
export const apiClient = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: config.requestTimeoutMs,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
})

// --- 401 hook (PR #2): the auth layer registers a handler that may refresh
// the session and retry the original request ONCE. The hook runs BEFORE error
// normalisation so a retried response resolves normally. This file stays free
// of auth logic — the single-flight refresh lives in services/authRefresh.js.
let onUnauthorized = null

/**
 * Register the auth layer's 401 handler (called once by setupAuthRefresh in
 * services/authRefresh.js). The handler receives the axios error (with
 * `.config`) and resolves with a retried axios response, or with null to let
 * the original failure normalise.
 * @param {(error: import('axios').AxiosError) => Promise<import('axios').AxiosResponse | null> | null} handler
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

apiClient.interceptors.response.use(
  async (response) => response,
  async (error) => {
    const config = error?.config ?? {}
    const is401 = error?.response?.status === 401
    // skipRefresh marks auth attempts themselves (login/refresh/logout) so a
    // wrong-password 401 is reported, not refreshed; hgRetried guards the
    // single retry so a second 401 normalises instead of looping.
    if (is401 && onUnauthorized && !config.skipRefresh && !config.hgRetried) {
      const retried = await onUnauthorized(error)
      if (retried) return retried
    }
    return Promise.reject(normaliseApiError(error))
  },
)

/**
 * GET with cancellation (the pattern every service function follows).
 * @param {string} path Path relative to the base URL.
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<unknown>} Parsed response body.
 */
export async function apiGet(path, options = {}) {
  const response = await apiClient.get(path, { signal: options.signal })
  return response.data
}
