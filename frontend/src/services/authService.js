import { apiClient } from './apiClient'

/**
 * @typedef {'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DEACTIVATED'} AccountStatus
 *
 * @typedef {object} AuthUser Mirrors GET /users/me (auth-api-needs.md; ASSUMED
 *   until Swagger overrides — the login response reuses this exact shape).
 * @property {number} id Numeric user id (provider URLs, e.g. reviews, use this).
 * @property {string} publicId Opaque string; never parsed.
 * @property {string} email
 * @property {string} phone E.164.
 * @property {string} firstName
 * @property {string} lastName
 * @property {string | null} profileImageUrl
 * @property {AccountStatus} accountStatus
 * @property {string | null} emailVerifiedAt ISO-8601.
 * @property {string | null} phoneVerifiedAt ISO-8601.
 * @property {string[]} roles e.g. ['CUSTOMER'].
 * @property {string[]} permissions Empty until the API returns them (Q18).
 *
 * @typedef {object} LoginResponse
 * @property {string} accessToken Access token for memory only (ADR-011).
 * @property {AuthUser} user
 *
 * @typedef {object} RefreshResponse
 * @property {string} accessToken
 * @property {number} expiresIn Seconds.
 *
 * @typedef {object} ChallengeResponse 202 LOGIN-challenge branch (grill Q20 /
 *   api-needs A-13): modelled by the state machine, not in the v1 UI.
 * @property {{ channel: 'EMAIL' | 'SMS', purpose: 'LOGIN' }} challenge
 *
 * @typedef {object} ProviderBasics Provider step-2 fields (prompt: provider
 *   type, display name, business name for BUSINESS, headline, experience).
 * @property {'INDIVIDUAL' | 'BUSINESS'} providerType
 * @property {string} displayName 1-60, shown to customers.
 * @property {string} [businessName] Required for BUSINESS.
 * @property {string} [headline] Optional one-line pitch, 0-120.
 * @property {number} yearsOfExperience 0-60.
 *
 * @typedef {object} RegisterPayload B-1 (api-needs), extended with the
 *   optional provider object for the two-step provider register.
 * @property {string} firstName 1-60.
 * @property {string} lastName 1-60.
 * @property {string} email
 * @property {string} phone E.164 +233….
 * @property {string} password 8-64.
 * @property {string} consentAcceptedAt ISO-8601 — the checkbox records when.
 * @property {ProviderBasics} [provider]
 *
 * @typedef {object} RegisterResponse
 * @property {'PENDING'} status Register never logs in (grill Q5).
 * @property {'EMAIL_VERIFICATION'} nextStep
 */

// Auth attempts themselves must never trigger the refresh interceptor (a
// wrong-password 401 on login is INVALID_CREDENTIALS, not an expired session):
// every call below sets skipRefresh on the config.
const AUTH_ATTEMPT = { skipRefresh: true }

export const authService = {
  /**
   * Create an account. Does NOT log in — the caller routes to verification
   * on 201 (grill Q5 / flow 1).
   * @param {RegisterPayload} payload
   * @returns {Promise<RegisterResponse>}
   */
  async register(payload) {
    const { data } = await apiClient.post('/auth/register', payload, AUTH_ATTEMPT)
    return data
  },

  /**
   * Submit the 6-digit code for the EMAIL channel (A-1; verify-phone A-2 is
   * the same shape, unused in the v1 UI). Resolves on 204; throws the
   * normalised ApiError on 409 already-used / 410 expired / 422 wrong code /
   * 429 rate-limited.
   * @param {string} email
   * @param {string} code
   * @returns {Promise<void>}
   */
  async verifyEmail(email, code, purpose) {
    const body = { email, code }
    if (purpose) body.purpose = purpose
    await apiClient.post('/auth/verify-email', body, AUTH_ATTEMPT)
  },

  /**
   * Confirm a pending phone change against the real /auth/verify-phone
   * endpoint (the backend requires purpose PHONE_CHANGE to take the change
   * path; a plain verify marks an existing account phone verified).
   * @param {string} phone E.164 phone being confirmed
   * @param {string} code
   * @param {string} purpose
   * @returns {Promise<void>}
   */
  async verifyPhone(phone, code, purpose) {
    const body = { phone, code }
    if (purpose) body.purpose = purpose
    await apiClient.post('/auth/verify-phone', body, AUTH_ATTEMPT)
  },

  /**
   * Complete registration verification over the chosen channel and receive a
   * real session (access token + refresh cookie), so the user lands in their
   * dashboard without a second sign in.
   * @param {string} email
   * @param {string} code
   * @param {'EMAIL' | 'SMS'} [channel]
   * @returns {Promise<LoginResponse>}
   */
  async verifyRegistration(email, code, channel = 'EMAIL') {
    const { data } = await apiClient.post(
      '/auth/verify-registration',
      { email, code, channel },
      AUTH_ATTEMPT,
    )
    return data
  },

  /**
   * Public delivery capabilities: which verification channels can actually
   * deliver right now (email configured, SMS configured or local log codes).
   * @returns {Promise<{ emailAvailable: boolean, smsAvailable: boolean, channels: string[] }>}
   */
  async fetchCapabilities() {
    const { data } = await apiClient.get('/auth/capabilities', AUTH_ATTEMPT)
    return data
  },

  /**
   * Resend the code (A-3). The response's retryAfterSeconds arms the shared
   * cooldown (authLimits) — the server is the authority on the cadence.
   * @param {{ channel: 'EMAIL' | 'SMS', purpose: string, target: string }} payload
   * @returns {Promise<{ retryAfterSeconds: number }>}
   */
  async resend(payload) {
    const { data } = await apiClient.post('/auth/resend', payload, AUTH_ATTEMPT)
    return data
  },
  /**
   * @param {string} identifier Email or E.164 phone in one field (grill Q6).
   * @param {string} password
   * @returns {Promise<{ status: number, data: LoginResponse | ChallengeResponse }>}
   *   200 -> LoginResponse; 202 -> ChallengeResponse.
   */
  async login(identifier, password) {
    const response = await apiClient.post(
      '/auth/login',
      { identifier, password },
      AUTH_ATTEMPT,
    )
    return { status: response.status, data: response.data }
  },

  /**
   * Cookie-based refresh: no token in the request body; the httpOnly cookie
   * travels automatically (grill Q3/Q9).
   * @returns {Promise<RefreshResponse>}
   */
  async refresh() {
    const { data } = await apiClient.post('/auth/refresh', null, AUTH_ATTEMPT)
    return data
  },

  /** Revokes the refresh session server-side; the cookie is cleared by the API. */
  async logout() {
    await apiClient.post('/auth/logout', null, AUTH_ATTEMPT)
  },

  /**
   * Request a reset link (flow 4). The API's confirmation is neutral
   * whether or not the account exists — the screen keeps fixed copy so the
   * response body never gets a chance to enumerate.
   * @param {string} email
   * @returns {Promise<void>}
   */
  async forgotPassword(email) {
    await apiClient.post('/auth/password/forgot', { email }, AUTH_ATTEMPT)
  },

  /**
   * Set a new password with the emailed token (A-4). 204 on success (other
   * sessions are revoked per the API); invalid/expired/used tokens throw 410
   * with the recovery path; the server is authoritative on composition (422).
   * @param {string} token
   * @param {string} newPassword
   * @returns {Promise<void>}
   */
  async resetPassword(token, newPassword) {
    await apiClient.post('/auth/password/reset', { token, newPassword }, AUTH_ATTEMPT)
  },

  /** @returns {Promise<AuthUser>} */
  async fetchMe() {
    const { data } = await apiClient.get('/users/me')
    return data
  },
}
