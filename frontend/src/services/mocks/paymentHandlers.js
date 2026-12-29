import { http, HttpResponse } from 'msw'

/**
 * Dev-only MSW mock handlers for previewing the Bookings & Paystack payment
 * interface when VITE_USE_MOCKS=true (never bundled into production builds
 * and never active against the real Spring Boot backend).
 *
 * Payments are persisted in sessionStorage/localStorage so full-page redirects
 * via window.location.assign() (matching Paystack hosted checkout) survive
 * into /app/payments/callback and back to /app/bookings.
 */
const STORAGE_KEY = 'handygrid.mock.payments.v1'

const mockBookings = [
  {
    id: 101,
    bookingType: 'INSTANT',
    status: 'CONFIRMED',
    serviceId: 12,
    serviceTitle: 'Home Electrical Safety Inspection',
    quotedAmount: '180.00',
    finalAmount: '180.00',
    currency: 'GHS',
    scheduledStart: '2026-12-30T10:00:00Z',
    serviceAddress: '14 Liberation Road',
    serviceCity: 'Accra',
  },
  {
    id: 102,
    bookingType: 'INSTANT',
    status: 'IN_PROGRESS',
    serviceId: 18,
    serviceTitle: 'AC Servicing & Gas Refill',
    quotedAmount: '320.00',
    finalAmount: '320.00',
    currency: 'GHS',
    scheduledStart: '2026-12-28T14:00:00Z',
    serviceAddress: '22 Windy Ridge',
    serviceCity: 'Takoradi',
  },
  {
    id: 103,
    bookingType: 'REQUEST',
    status: 'PENDING',
    serviceId: 21,
    serviceTitle: 'Kitchen Plumbing Leak Repair',
    quotedAmount: '150.00',
    finalAmount: null,
    currency: 'GHS',
    scheduledStart: '2027-01-02T09:30:00Z',
    serviceAddress: '8 Airport Residential Area',
    serviceCity: 'Accra',
  },
]

const SEED_PAYMENTS = [
  {
    id: 502,
    bookingId: 102,
    status: 'SUCCESS',
    amount: '320.00',
    currency: 'GHS',
    reference: 'hg_demo_paid_502',
    paidAt: '2026-12-28T13:45:00Z',
    createdAt: '2026-12-28T13:42:00Z',
  },
]

function loadPayments() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // Fall back to seed data if storage is unavailable.
  }
  return SEED_PAYMENTS.map((p) => ({ ...p }))
}

function savePayments(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Ignore storage quota / privacy errors in dev mocks.
  }
}

export const paymentHandlers = [
  http.get('/api/v1/bookings/me', () => HttpResponse.json(mockBookings)),

  http.get('/api/v1/payments/me', () => HttpResponse.json(loadPayments())),

  http.get('/api/v1/payments/booking/:bookingId', ({ params }) => {
    const id = Number(params.bookingId)
    const found = loadPayments().find((p) => p.bookingId === id)
    if (!found) {
      return HttpResponse.json({ code: 'NOT_FOUND', detail: 'Payment not found' }, { status: 404 })
    }
    return HttpResponse.json(found)
  }),

  http.post('/api/v1/payments/initialize', async ({ request }) => {
    const body = await request.json()
    const booking = mockBookings.find((b) => b.id === Number(body?.bookingId))
    if (!booking) {
      return HttpResponse.json({ code: 'NOT_FOUND', detail: 'Booking not found' }, { status: 404 })
    }
    const payments = loadPayments()
    const existing = payments.find((p) => p.bookingId === booking.id && p.status === 'PENDING')
    const reference = existing?.reference || `hg_demo_${booking.id}_${Date.now()}`
    const amount = String(booking.finalAmount ?? booking.quotedAmount ?? '180.00')
    const paymentId = existing?.id || 600 + payments.length
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
    const authorizationUrl = `${origin}/app/payments/callback?reference=${encodeURIComponent(reference)}`

    if (!existing) {
      payments.unshift({
        id: paymentId,
        bookingId: booking.id,
        status: 'PENDING',
        amount,
        currency: booking.currency || 'GHS',
        reference,
        paidAt: null,
        createdAt: new Date().toISOString(),
      })
      savePayments(payments)
    }

    return HttpResponse.json(
      {
        paymentId,
        reference,
        authorizationUrl,
        amount,
        currency: booking.currency || 'GHS',
      },
      { status: 201 },
    )
  }),

  http.get('/api/v1/payments/verify/:reference', ({ params }) => {
    const ref = String(params.reference)
    const payments = loadPayments()
    const found = payments.find((p) => p.reference === ref)
    if (!found) {
      return HttpResponse.json({ code: 'NOT_FOUND', detail: 'Payment not found' }, { status: 404 })
    }
    if (found.status !== 'SUCCESS') {
      found.status = 'SUCCESS'
      found.paidAt = new Date().toISOString()
      savePayments(payments)
    }
    return HttpResponse.json(found)
  }),

  http.get('/api/v1/payments/:id', ({ params }) => {
    const id = Number(params.id)
    const found = loadPayments().find((p) => p.id === id)
    if (!found) {
      return HttpResponse.json({ code: 'NOT_FOUND', detail: 'Payment not found' }, { status: 404 })
    }
    return HttpResponse.json(found)
  }),
]
