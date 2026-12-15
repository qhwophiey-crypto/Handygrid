import axios from 'axios'
import { config } from '../app/config'
import { normaliseApiError } from '../utils/errors'

/**
 * Dedicated administrator authentication (backend contract):
 *   POST /api/v1/admin/auth/login { email, password }
 *     200 { accessToken, expiresInSeconds, admin }
 *     401 INVALID_CREDENTIALS with a generic detail for unknown accounts,
 *         non-admin accounts and wrong passwords
 *     403 FORBIDDEN with its detail shown verbatim on the sign in page
 *   GET /api/v1/admin/auth/me (Bearer admin token) returns the admin object
 *   POST /api/v1/admin/auth/logout returns 204
 *
 * This client is deliberately separate from the customer apiClient. It never
 * attaches the customer access token, it never goes through the customer
 * refresh interceptor, and there is no refresh flow for admin sessions. A
 * 401 from an admin API clears the stored admin session and sends the
 * browser to the admin sign in page.
 *
 * @typedef {object} AdminProfile
 * @property {string} id
 * @property {string} email
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} role e.g. 'ADMIN' or 'SUPER_ADMIN'
 */

export const ADMIN_TOKEN_KEY = 'handygrid.admin.token'
export const ADMIN_USER_KEY = 'handygrid.admin.user'

function readStorage(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable in private modes. The request has still
    // succeeded for this page load, and the caller keeps the returned data.
  }
}

/** @returns {string | null} The stored admin token, never the customer token. */
export function getAdminToken() {
  return readStorage(ADMIN_TOKEN_KEY)
}

/** @returns {AdminProfile | null} The stored admin profile, if one was saved. */
export function getStoredAdmin() {
  const raw = readStorage(ADMIN_USER_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

/** Clear the stored admin token and profile. Customer session state is untouched. */
export function clearAdminSession() {
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY)
    window.localStorage.removeItem(ADMIN_USER_KEY)
  } catch {
    // See writeStorage.
  }
}

function storeAdminProfile(admin) {
  if (admin && typeof admin === 'object') {
    writeStorage(ADMIN_USER_KEY, JSON.stringify(admin))
  }
}

function safeAdminReturnTo() {
  if (typeof window === 'undefined') return '/admin'
  const target = `${window.location.pathname}${window.location.search}`
  if (
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.startsWith('/admin/login')
  ) {
    return target
  }
  return '/admin'
}

function redirectToAdminLogin() {
  if (typeof window === 'undefined') return
  const pathname = window.location.pathname
  if (!pathname.startsWith('/admin') || pathname.startsWith('/admin/login')) return
  const returnTo = safeAdminReturnTo()
  try {
    window.location.assign(
      `/admin/login?returnTo=${encodeURIComponent(returnTo)}`,
    )
  } catch {
    // Navigation can be unavailable in embedded test environments. The
    // stored session has already been cleared, and the route guard will
    // redirect on the next render.
  }
}

/**
 * The admin API client. Same base URL as the customer apiClient
 * (config.apiBaseUrl, '/api/v1' by default), so admin paths below stay
 * short ('/admin/auth/login') while resolving to the contracted
 * '/api/v1/admin/auth/login' URL.
 *
 * @type {import('axios').AxiosInstance}
 */
export const adminApiClient = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: config.requestTimeoutMs,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
})

// Attach ONLY the admin token. The customer token lives in memory in
// features/auth/tokenStore.js and is never read here.
adminApiClient.interceptors.request.use((requestConfig) => {
  const token = getAdminToken()
  if (token) {
    requestConfig.headers.Authorization = `Bearer ${token}`
  }
  return requestConfig
})

adminApiClient.interceptors.response.use(
  async (response) => response,
  async (error) => {
    const requestUrl = String(error?.config?.url ?? '')
    const isLoginAttempt = requestUrl.includes('/admin/auth/login')
    if (error?.response?.status === 401 && !isLoginAttempt) {
      clearAdminSession()
      // The logout call is best effort and its caller navigates in the SPA,
      // so only non-logout admin API failures force a browser redirect here.
      if (!requestUrl.includes('/admin/auth/logout')) {
        redirectToAdminLogin()
      }
    }
    return Promise.reject(normaliseApiError(error))
  },
)

/**
 * Sign an administrator in with the dedicated admin endpoint.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ accessToken: string, expiresInSeconds?: number, admin: AdminProfile }>}
 *   Resolves with the backend payload after storing the token and profile.
 *   Rejects with the normalised ApiError (401 generic, 403 with detail).
 */
export async function loginAdmin(email, password) {
  const { data } = await adminApiClient.post('/admin/auth/login', {
    email,
    password,
  })
  if (data?.accessToken) {
    writeStorage(ADMIN_TOKEN_KEY, data.accessToken)
  }
  if (data?.admin) {
    storeAdminProfile(data.admin)
  }
  return data
}

/**
 * Fetch the signed in administrator profile from the admin token.
 * @returns {Promise<AdminProfile>}
 */
export async function fetchAdminMe() {
  const { data } = await adminApiClient.get('/admin/auth/me')
  const admin = data?.admin && typeof data.admin === 'object' ? data.admin : data
  storeAdminProfile(admin)
  return admin
}

/** Alias matching the customer authService naming. */
export const fetchMe = fetchAdminMe

/**
 * Sign the administrator out. The backend call is best effort: any failure
 * still clears the stored admin session locally.
 * @returns {Promise<void>}
 */
export async function logoutAdmin() {
  try {
    if (getAdminToken()) {
      await adminApiClient.post('/admin/auth/logout', null)
    }
  } catch {
    // A failed server side sign out must never block the local sign out.
  } finally {
    clearAdminSession()
  }
}

export const adminAuthService = {
  loginAdmin,
  fetchMe,
  fetchAdminMe,
  logoutAdmin,
  logout: logoutAdmin,
}
