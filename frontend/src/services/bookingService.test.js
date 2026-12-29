import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import {
  acceptBooking,
  cancelBooking,
  completeBooking,
  confirmBookingCompletion,
  createBooking,
  fetchBooking,
  fetchBookingHistory,
  fetchMyBookings,
  rejectBooking,
  startBooking,
} from './bookingService'

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const sampleBooking = {
  id: 42,
  publicId: 'BK-42',
  bookingReference: 'HG-TKD-123456',
  customerId: 11,
  customerName: 'Ama Serwaa',
  providerId: 7,
  providerDisplayName: 'Kwabena Repairs',
  serviceId: 12,
  serviceTitle: 'Deep Home Cleaning',
  pricingOptionId: 4,
  pricingOptionName: 'Standard 60 minutes',
  bookingType: 'REQUEST',
  status: 'PENDING',
  scheduledStart: '2026-12-23T10:00:00',
  scheduledEnd: '2026-12-23T11:00:00',
  serviceAddressSnapshot: '12 Beach Road, Takoradi',
  serviceArea: 'Windy Ridge',
  serviceCity: 'Takoradi',
  serviceLatitude: 4.8977,
  serviceLongitude: -1.746,
  customerNotes: 'Gate code 4321',
  quotedAmount: 120,
  finalAmount: null,
  currency: 'GHS',
  cancellationReason: null,
  acceptedAt: null,
  startedAt: null,
  completedAt: null,
  customerConfirmedAt: null,
  cancelledAt: null,
  createdAt: '2026-12-22T10:00:00',
  updatedAt: '2026-12-22T10:00:00',
  request: {
    customerMessage: 'Please bring supplies',
    providerResponse: null,
    respondedAt: null,
    expiresAt: null,
  },
}

const createPayload = {
  serviceId: 12,
  pricingOptionId: 4,
  bookingType: 'REQUEST',
  scheduledStart: '2026-12-23T10:00:00',
  scheduledEnd: '2026-12-23T11:00:00',
  serviceAddress: '12 Beach Road, Takoradi',
  serviceArea: 'Windy Ridge',
  serviceCity: 'Takoradi',
  serviceLatitude: 4.8977,
  serviceLongitude: -1.746,
  customerNotes: 'Gate code 4321',
  requestMessage: 'Please bring supplies',
}

describe('bookingService', () => {
  it('createBooking POSTs the payload and returns the raw 201 booking', async () => {
    let seenBody

    server.use(
      http.post('/api/v1/bookings', async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json(sampleBooking, { status: 201 })
      }),
    )

    const result = await createBooking(createPayload)

    expect(seenBody).toEqual(createPayload)
    expect(result).toMatchObject({
      id: 42,
      status: 'PENDING',
      providerId: 7,
      quotedAmount: 120,
    })
  })

  it('fetchMyBookings GETs /bookings/me and returns the array', async () => {
    server.use(
      http.get('/api/v1/bookings/me', () => HttpResponse.json([sampleBooking])),
    )

    const result = await fetchMyBookings()

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 42, bookingReference: 'HG-TKD-123456' })
  })

  it('fetchBooking GETs one booking by id', async () => {
    server.use(
      http.get('/api/v1/bookings/:bookingId', ({ params }) => {
        expect(params.bookingId).toBe('42')
        return HttpResponse.json(sampleBooking)
      }),
    )

    await expect(fetchBooking(42)).resolves.toMatchObject({ id: 42 })
  })

  it('fetchBookingHistory GETs booking history', async () => {
    const history = [
      {
        id: 1,
        bookingId: 42,
        oldStatus: null,
        newStatus: 'PENDING',
        reason: null,
        changedByName: 'Ama Serwaa',
        createdAt: '2026-12-22T10:00:00',
      },
    ]

    server.use(
      http.get('/api/v1/bookings/:bookingId/history', () => HttpResponse.json(history)),
    )

    await expect(fetchBookingHistory(42)).resolves.toEqual(history)
  })

  it('provider transitions POST to their endpoints and return updated bookings', async () => {
    const calls = []

    server.use(
      http.post('/api/v1/bookings/:bookingId/accept', ({ params }) => {
        calls.push(['accept', params.bookingId])
        return HttpResponse.json({ ...sampleBooking, status: 'CONFIRMED' })
      }),
      http.post('/api/v1/bookings/:bookingId/start', ({ params }) => {
        calls.push(['start', params.bookingId])
        return HttpResponse.json({ ...sampleBooking, status: 'IN_PROGRESS' })
      }),
      http.post('/api/v1/bookings/:bookingId/complete', ({ params }) => {
        calls.push(['complete', params.bookingId])
        return HttpResponse.json({ ...sampleBooking, status: 'COMPLETED' })
      }),
      http.post('/api/v1/bookings/:bookingId/confirm-completion', ({ params }) => {
        calls.push(['confirm-completion', params.bookingId])
        return HttpResponse.json({ ...sampleBooking, status: 'COMPLETED' })
      }),
    )

    await expect(acceptBooking(42)).resolves.toMatchObject({ status: 'CONFIRMED' })
    await expect(startBooking(42)).resolves.toMatchObject({ status: 'IN_PROGRESS' })
    await expect(completeBooking(42)).resolves.toMatchObject({ status: 'COMPLETED' })
    await expect(confirmBookingCompletion(42)).resolves.toMatchObject({
      status: 'COMPLETED',
    })

    expect(calls).toEqual([
      ['accept', '42'],
      ['start', '42'],
      ['complete', '42'],
      ['confirm-completion', '42'],
    ])
  })

  it('rejectBooking trims and sends the required reason', async () => {
    let seenBody

    server.use(
      http.post('/api/v1/bookings/:bookingId/reject', async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json({
          ...sampleBooking,
          status: 'REJECTED',
          request: {
            ...sampleBooking.request,
            providerResponse: 'Supplier unavailable that day',
          },
        })
      }),
    )

    const result = await rejectBooking(42, '  Supplier unavailable that day  ')

    expect(seenBody).toEqual({ reason: 'Supplier unavailable that day' })
    expect(result.status).toBe('REJECTED')
  })

  it('cancelBooking trims and sends the required reason', async () => {
    let seenBody

    server.use(
      http.post('/api/v1/bookings/:bookingId/cancel', async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json({
          ...sampleBooking,
          status: 'CANCELLED',
          cancellationReason: 'Customer travelling',
        })
      }),
    )

    const result = await cancelBooking(42, '  Customer travelling  ')

    expect(seenBody).toEqual({ reason: 'Customer travelling' })
    expect(result).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'Customer travelling',
    })
  })
})
