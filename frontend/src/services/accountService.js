import { apiClient } from './apiClient'

/**
 * Account-area service (PR #8). Every endpoint here is ASSUMED per
 * docs/frontend/auth-api-needs.md (A-5..A-12, A-14, A-15) and served by the
 * MSW mocks until Swagger lands — then PR #9 (integration hardening) runs
 * the same journeys against the live backend.
 *
 * @typedef {import('./authService').AuthUser} AuthUser
 *
 * @typedef {object} Address A-9 shape.
 * @property {string} id
 * @property {string} label
 * @property {string} recipientName
 * @property {string} phone
 * @property {string} addressLine1
 * @property {string} addressLine2
 * @property {string} area
 * @property {string} city
 * @property {string} region
 * @property {string} countryCode
 * @property {string} postalCode
 * @property {boolean} isDefault
 *
 * @typedef {object} Session A-10 shape.
 * @property {string} id
 * @property {string} deviceLabel
 * @property {string} userAgent
 * @property {boolean} current
 * @property {string} createdAt
 * @property {string} expiresAt
 *
 * @typedef {object} NotificationPreferences A-14 (ASSUMED) shape.
 * @property {boolean} emailBookingUpdates
 * @property {boolean} smsBookingUpdates
 * @property {boolean} emailMarketing
 * @property {boolean} smsMarketing
 */

/** PATCH /users/me (K-7): names. Phone changes ride the OTP flow, not this. */
export async function updateProfile({ firstName, lastName }) {
  const { data } = await apiClient.patch('/users/me', { firstName, lastName })
  return data
}

/** POST /auth/password/change (A-5). */
export async function changePassword({ currentPassword, newPassword }) {
  await apiClient.post('/auth/password/change', {
    currentPassword,
    newPassword,
  })
}

/** POST /auth/email/change (A-6): sends the EMAIL_CHANGE code. */
export async function requestEmailChange(newEmail) {
  await apiClient.post('/auth/email/change', { newEmail })
}

/** POST /auth/verify-email purpose=EMAIL_CHANGE (A-6): confirms + re-keys. */
export async function confirmEmailChange(newEmail, code) {
  await apiClient.post('/auth/verify-email', {
    email: newEmail,
    code,
    purpose: 'EMAIL_CHANGE',
  })
}

/** POST /auth/phone/change (A-7): sends the PHONE_CHANGE code. */
export async function requestPhoneChange(newPhone) {
  await apiClient.post('/auth/phone/change', { newPhone })
}

/** POST /auth/verify-phone purpose=PHONE_CHANGE (A-7). */
export async function confirmPhoneChange(newPhone, code) {
  await apiClient.post('/auth/verify-phone', {
    phone: newPhone,
    code,
    purpose: 'PHONE_CHANGE',
  })
}

/** POST /users/me/photo (A-15, ASSUMED): multipart 'file' → CDN URL. */
export async function uploadPhoto(file) {
  const form = new FormData()
  form.append('file', file, 'photo.jpg')
  const { data } = await apiClient.post('/users/me/photo', form)
  return /** @type {{ profileImageUrl: string }} */ (data)
}

/** GET /users/me/addresses (A-9). */
export async function fetchAddresses() {
  const { data } = await apiClient.get('/users/me/addresses')
  return /** @type {Address[]} */ (data)
}

/** POST /users/me/addresses (A-9). */
export async function createAddress(address) {
  const { data } = await apiClient.post('/users/me/addresses', address)
  return /** @type {Address} */ (data)
}

/** PATCH /users/me/addresses/{id} (A-9). */
export async function updateAddress(id, address) {
  const { data } = await apiClient.patch(`/users/me/addresses/${id}`, address)
  return /** @type {Address} */ (data)
}

/** DELETE /users/me/addresses/{id} (A-9). */
export async function deleteAddress(id) {
  await apiClient.delete(`/users/me/addresses/${id}`)
}

/** GET /regions (A-8). */
export async function fetchRegions() {
  const { data } = await apiClient.get('/regions')
  return /** @type {{ id: string, name: string }[]} */ (data)
}

/** GET /regions/{id}/cities (A-8). */
export async function fetchCities(regionId) {
  const { data } = await apiClient.get(`/regions/${regionId}/cities`)
  return /** @type {{ id: string, name: string }[]} */ (data)
}

/** GET /auth/sessions (A-10). */
export async function fetchSessions() {
  const { data } = await apiClient.get('/auth/sessions')
  return /** @type {Session[]} */ (data)
}

/** DELETE /auth/sessions/{id} (A-11). */
export async function revokeSession(id) {
  await apiClient.delete(`/auth/sessions/${id}`)
}

/** POST /auth/sessions/revoke-others (A-11). */
export async function revokeOtherSessions() {
  await apiClient.post('/auth/sessions/revoke-others')
}

/** GET /users/me/notification-preferences (A-14, ASSUMED). */
export async function fetchPreferences() {
  const { data } = await apiClient.get('/users/me/notification-preferences')
  return /** @type {NotificationPreferences} */ (data)
}

/** PATCH /users/me/notification-preferences (A-14, ASSUMED). */
export async function savePreferences(patch) {
  const { data } = await apiClient.patch(
    '/users/me/notification-preferences',
    patch,
  )
  return /** @type {NotificationPreferences} */ (data)
}

/** POST /users/me/deactivate (A-12): password re-auth → DEACTIVATED. */
export async function deactivateAccount(password) {
  await apiClient.post('/users/me/deactivate', { password })
}
