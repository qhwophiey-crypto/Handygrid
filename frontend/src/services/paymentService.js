import { apiClient } from './apiClient'

/**
 * Customer payments API client (/api/v1/payments, backed by Paystack).
 * Responses are raw DTOs (no ApiResponse wrapper); errors are normalised by apiClient.
 *
 * @typedef {object} InitializedPayment
 * @property {number} paymentId
 * @property {string} reference
 * @property {string | null} authorizationUrl
 * @property {string} amount Decimal string (e.g. "180.00")
 * @property {string} currency ISO-4217 code (e.g. "GHS")
 *
 * @typedef {object} PaymentView
 * @property {number} id
 * @property {number} bookingId
 * @property {'INITIALIZED'|'PENDING'|'SUCCESS'|'FAILED'|'CANCELLED'|'REFUNDED'|'PARTIALLY_REFUNDED'} status
 * @property {string} amount Decimal string
 * @property {string} currency ISO-4217 code
 * @property {string} reference Paystack transaction reference
 * @property {string | null} paidAt ISO-8601 timestamp
 * @property {string | null} createdAt ISO-8601 timestamp
 */

const PAYABLE_BOOKING_STATUSES = new Set(['CONFIRMED', 'IN_PROGRESS'])
const PAID_PAYMENT_STATUSES = new Set(['SUCCESS', 'REFUNDED', 'PARTIALLY_REFUNDED'])

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Initialize a Paystack hosted checkout session for a booking.
 * The server derives amount and currency strictly from the booking.
 *
 * @param {number} bookingId
 * @param {string} [idempotencyKey]
 * @returns {Promise<InitializedPayment>}
 */
export async function initializePayment(bookingId, idempotencyKey = generateIdempotencyKey()) {
  const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined
  const { data } = await apiClient.post(
    '/payments/initialize',
    { bookingId },
    headers ? { headers } : undefined,
  )
  return data
}

/**
 * Verify a payment with the server (and Paystack if still in flight) by reference.
 *
 * @param {string} reference
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<PaymentView>}
 */
export async function verifyPayment(reference, options = {}) {
  const { data } = await apiClient.get(`/payments/verify/${encodeURIComponent(reference)}`, {
    signal: options.signal,
  })
  return data
}

/**
 * Fetch the server's view of a single payment by id (re-verifies if in flight).
 *
 * @param {number} paymentId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<PaymentView>}
 */
export async function getPayment(paymentId, options = {}) {
  const { data } = await apiClient.get(`/payments/${paymentId}`, {
    signal: options.signal,
  })
  return data
}

/**
 * Fetch the latest payment for a booking, or null if no payment exists yet (404).
 *
 * @param {number} bookingId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<PaymentView | null>}
 */
export async function fetchBookingPayment(bookingId, options = {}) {
  try {
    const { data } = await apiClient.get(`/payments/booking/${bookingId}`, {
      signal: options.signal,
    })
    return data
  } catch (err) {
    if (err?.status === 404) {
      return null
    }
    throw err
  }
}

/**
 * Fetch the authenticated customer's recent payments (newest first).
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<PaymentView[]>}
 */
export async function fetchMyPayments(options = {}) {
  const { data } = await apiClient.get('/payments/me', {
    signal: options.signal,
  })
  return Array.isArray(data) ? data : []
}

/**
 * Fetch the authenticated customer's bookings from /api/v1/bookings/me so the
 * payment view can display payable bookings without touching bookingService.js.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
export async function fetchCustomerBookingsForPayment(options = {}) {
  const { data } = await apiClient.get('/bookings/me', {
    signal: options.signal,
  })
  return Array.isArray(data) ? data : []
}

/**
 * True when a booking can currently be paid via Paystack.
 *
 * @param {{ status?: string } | null | undefined} booking
 * @param {PaymentView | null | undefined} [payment]
 */
export function isBookingPayable(booking, payment = null) {
  const bookingStatus = String(booking?.status || '').toUpperCase()
  if (!PAYABLE_BOOKING_STATUSES.has(bookingStatus)) {
    return false
  }
  const paymentStatus = String(payment?.status || '').toUpperCase()
  return !PAID_PAYMENT_STATUSES.has(paymentStatus)
}

/**
 * Format a decimal string/number payment amount with currency code.
 *
 * @param {string | number | null | undefined} amount
 * @param {string} [currency='GHS']
 */
export function formatPaymentAmount(amount, currency = 'GHS') {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return ''
  const formatted = new Intl.NumberFormat('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric)
  return currency === 'GHS' ? `GH₵ ${formatted}` : `${currency} ${formatted}`
}
