import { apiClient } from './apiClient'

/**
 * Provider journey / location tracking API (HG-67).
 * Bookings and booking-scoped tracking endpoints live under /api/v1.
 */

/** GET /bookings/me */
export async function fetchMyBookings({ signal } = {}) {
  const { data } = await apiClient.get('/bookings/me', { signal })
  return data?.data ?? []
}

/** POST /bookings/{bookingId}/location-session */
export async function startJourney(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/location-session`)
  return data?.data
}

/** GET /bookings/{bookingId}/location-session (404 when none exists yet) */
export async function fetchJourneySession(bookingId, { signal } = {}) {
  const { data } = await apiClient.get(`/bookings/${bookingId}/location-session`, { signal })
  return data?.data ?? null
}

/** POST /bookings/{bookingId}/location-updates */
export async function postLocationUpdate(bookingId, payload) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/location-updates`, payload)
  return data?.data
}

/** POST /bookings/{bookingId}/location-session/stop */
export async function stopJourney(bookingId) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/location-session/stop`)
  return data?.data
}

/** GET /bookings/{bookingId}/location/latest (404 when no point yet) */
export async function fetchLatestLocation(bookingId, { signal } = {}) {
  const { data } = await apiClient.get(`/bookings/${bookingId}/location/latest`, { signal })
  return data?.data ?? null
}

/** GET /bookings/{bookingId}/location-updates?page=&size= */
export async function fetchLocationHistory(bookingId, { page = 0, size = 50, signal } = {}) {
  const { data } = await apiClient.get(`/bookings/${bookingId}/location-updates`, {
    params: { page, size },
    signal,
  })
  return data?.data ?? { content: [], totalElements: 0, totalPages: 0, number: 0 }
}
