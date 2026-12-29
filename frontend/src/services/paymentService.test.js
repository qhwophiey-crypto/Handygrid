import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import {
  fetchBookingPayment,
  fetchMyPayments,
  formatPaymentAmount,
  getPayment,
  initializePayment,
  isBookingPayable,
  verifyPayment,
} from './paymentService'

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const samplePayment = {
  id: 14,
  bookingId: 42,
  status: 'SUCCESS',
  amount: '180.00',
  currency: 'GHS',
  reference: 'hg_test_ref_123',
  paidAt: '2026-12-28T10:15:00',
  createdAt: '2026-12-28T10:14:00',
}

describe('paymentService', () => {
  it('initializePayment posts bookingId with Idempotency-Key header and returns raw payload', async () => {
    let seenBody
    let seenKey
    server.use(
      http.post('/api/v1/payments/initialize', async ({ request }) => {
        seenBody = await request.json()
        seenKey = request.headers.get('Idempotency-Key')
        return HttpResponse.json(
          {
            paymentId: 14,
            reference: 'hg_test_ref_123',
            authorizationUrl: 'https://checkout.paystack.com/abc123',
            amount: '180.00',
            currency: 'GHS',
          },
          { status: 201 },
        )
      }),
    )

    const result = await initializePayment(42, 'idem-key-1')

    expect(seenBody).toEqual({ bookingId: 42 })
    expect(seenKey).toBe('idem-key-1')
    expect(result).toMatchObject({
      paymentId: 14,
      reference: 'hg_test_ref_123',
      authorizationUrl: 'https://checkout.paystack.com/abc123',
    })
  })

  it('verifyPayment calls /payments/verify/:reference', async () => {
    server.use(
      http.get('/api/v1/payments/verify/:reference', ({ params }) => {
        expect(params.reference).toBe('hg_test_ref_123')
        return HttpResponse.json(samplePayment)
      }),
    )

    await expect(verifyPayment('hg_test_ref_123')).resolves.toMatchObject({
      id: 14,
      status: 'SUCCESS',
    })
  })

  it('getPayment calls /payments/:id', async () => {
    server.use(
      http.get('/api/v1/payments/:id', ({ params }) => {
        expect(params.id).toBe('14')
        return HttpResponse.json(samplePayment)
      }),
    )

    await expect(getPayment(14)).resolves.toMatchObject({ id: 14, bookingId: 42 })
  })

  it('fetchBookingPayment returns null on 404 instead of throwing', async () => {
    server.use(
      http.get('/api/v1/payments/booking/:bookingId', () =>
        HttpResponse.json({ code: 'NOT_FOUND', detail: 'Payment not found' }, { status: 404 }),
      ),
    )

    await expect(fetchBookingPayment(42)).resolves.toBeNull()
  })

  it('fetchMyPayments returns the array of payments', async () => {
    server.use(http.get('/api/v1/payments/me', () => HttpResponse.json([samplePayment])))

    await expect(fetchMyPayments()).resolves.toHaveLength(1)
  })

  it('isBookingPayable allows unpaid CONFIRMED/IN_PROGRESS bookings only', () => {
    expect(isBookingPayable({ status: 'CONFIRMED' }, null)).toBe(true)
    expect(isBookingPayable({ status: 'IN_PROGRESS' }, { status: 'FAILED' })).toBe(true)
    expect(isBookingPayable({ status: 'CONFIRMED' }, { status: 'SUCCESS' })).toBe(false)
    expect(isBookingPayable({ status: 'PENDING' }, null)).toBe(false)
    expect(isBookingPayable({ status: 'CANCELLED' }, null)).toBe(false)
  })

  it('formatPaymentAmount formats GHS cleanly', () => {
    expect(formatPaymentAmount('180.00', 'GHS')).toBe('GH₵ 180.00')
    expect(formatPaymentAmount('1250.5', 'GHS')).toBe('GH₵ 1,250.50')
  })
})
