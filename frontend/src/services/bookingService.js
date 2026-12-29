import { apiClient } from './apiClient'

/**
 * Real bookings API client (backend ApiV1BookingsController, Phase 2).
 * Contract: docs/bookings-api.md.
 *
 * Important identifier note:
 * - BookingResponse.providerId is the provider PROFILE id.
 * - Public provider review URLs use the provider USER id.
 * Do not conflate those identifiers.
 */

/**
 * @typedef {object} Booking
 * @property {number} id
 * @property {string} publicId
 * @property {string} bookingReference
 * @property {number} customerId
 * @property {string} customerName
 * @property {number} providerId Provider-profile id.
 * @property {number | null} [providerUserId] Provider user id for review URLs.
 * @property {string} providerDisplayName
 * @property {number} serviceId
 * @property {string} serviceTitle
 * @property {number | null} pricingOptionId
 * @property {string | null} pricingOptionName
 * @property {'INSTANT' | 'REQUEST'} bookingType
 * @property {string} status
 * @property {string} scheduledStart ISO local date-time.
 * @property {string | null} scheduledEnd ISO local date-time.
 * @property {string} serviceAddressSnapshot
 * @property {string | null} serviceArea
 * @property {string | null} serviceCity
 * @property {number | null} serviceLatitude
 * @property {number | null} serviceLongitude
 * @property {string | null} customerNotes
 * @property {number} quotedAmount
 * @property {number | null} finalAmount
 * @property {string} currency
 * @property {string | null} cancellationReason
 * @property {string | null} acceptedAt
 * @property {string | null} startedAt
 * @property {string | null} completedAt
 * @property {string | null} customerConfirmedAt
 * @property {string | null} cancelledAt
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {object | null} request
 */

/**
 * @typedef {object} CreateBookingPayload
 * @property {number} serviceId
 * @property {number} [pricingOptionId]
 * @property {'INSTANT' | 'REQUEST'} bookingType
 * @property {string} scheduledStart ISO local date-time in the future.
 * @property {string} [scheduledEnd] ISO local date-time.
 * @property {string} serviceAddress
 * @property {string} [serviceArea]
 * @property {string} [serviceCity]
 * @property {number} [serviceLatitude]
 * @property {number} [serviceLongitude]
 * @property {string} [customerNotes]
 * @property {string} [requestMessage]
 */

/**
 * Create a booking. The amount is calculated by the backend; the client
 * must never send quotedAmount or finalAmount.
 *
 * @param {CreateBookingPayload} payload
 * @returns {Promise<Booking>}
 */
export async function createBooking(payload) {
  const { data } = await apiClient.post('/bookings', payload)
  return data
}

/**
 * Fetch bookings for the signed-in user. The backend resolves whether the
 * caller is acting as a customer or through a provider profile.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Booking[]>}
 */
export async function fetchMyBookings(options = {}) {
  const { data } = await apiClient.get('/bookings/me', {
    signal: options.signal,
  })
  return data
}

/**
 * Fetch one booking the caller participates in.
 *
 * @param {number} bookingId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Booking>}
 */
export async function fetchBooking(bookingId, options = {}) {
  const { data } = await apiClient.get(`/bookings/${bookingId}`, {
    signal: options.signal,
  })
  return data
}

/**
 * Fetch a booking's status-history entries.
 *
 * @param {number} bookingId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object[]>}
 */
export async function fetchBookingHistory(bookingId, options = {}) {
  const { data } = await apiClient.get(`/bookings/${bookingId}/history`, {
    signal: options.signal,
  })
  return data
}

/**
 * Provider accepts a REQUEST booking.
 *
 * @param {number} bookingId
 * @returns {Promise<Booking>}
 */
export async function acceptBooking(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/accept`)
  return data
}

/**
 * Provider rejects a REQUEST booking. A reason is required by the API.
 *
 * @param {number} bookingId
 * @param {string} reason
 * @returns {Promise<Booking>}
 */
export async function rejectBooking(bookingId, reason) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/reject`, {
    reason: reason.trim(),
  })
  return data
}

/**
 * Cancel a booking. A reason is required by the API.
 *
 * @param {number} bookingId
 * @param {string} reason
 * @returns {Promise<Booking>}
 */
export async function cancelBooking(bookingId, reason) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/cancel`, {
    reason: reason.trim(),
  })
  return data
}

/**
 * Provider starts work on an accepted booking.
 *
 * @param {number} bookingId
 * @returns {Promise<Booking>}
 */
export async function startBooking(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/start`)
  return data
}

/**
 * Provider marks an in-progress booking completed.
 *
 * @param {number} bookingId
 * @returns {Promise<Booking>}
 */
export async function completeBooking(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/complete`)
  return data
}

/**
 * Customer confirms provider-reported completion.
 *
 * @param {number} bookingId
 * @returns {Promise<Booking>}
 */
export async function confirmBookingCompletion(bookingId) {
  const { data } = await apiClient.post(
    `/bookings/${bookingId}/confirm-completion`,
  )
  return data
}
