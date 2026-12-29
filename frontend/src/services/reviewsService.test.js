import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import {
  fetchMyReview,
  fetchProviderReviews,
  fetchRatingSummary,
  respondToReview,
  setReviewVisibility,
  submitReview,
} from './reviewsService'

// Seam: the reviews service layer against per-test MSW handlers (same
// pattern as catalogService.test.js) — pins URLs, payloads and the raw
// (unwrapped) response contract. The shared mocks/server is the browser
// worker, never started in unit tests.

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const sampleReview = {
  id: 9,
  bookingId: 42,
  rating: 5,
  reviewText: 'Great work',
  comment: 'Great work',
  visibility: 'VISIBLE',
  authorName: 'Ama Serwaa',
  locality: 'Takoradi',
  createdAt: '2026-12-20T10:00:00',
}

describe('reviewsService', () => {
  it('submitReview posts rating + trimmed text and unwraps the 201 body', async () => {
    let seenBody
    server.use(
      http.post('/api/v1/bookings/:bookingId/reviews', async ({ request, params }) => {
        seenBody = await request.json()
        expect(params.bookingId).toBe('42')
        return HttpResponse.json(sampleReview, { status: 201 })
      }),
    )

    const result = await submitReview(42, { rating: 5, reviewText: '  Great work  ' })

    expect(seenBody).toEqual({ rating: 5, reviewText: 'Great work' })
    expect(result).toMatchObject({ id: 9, rating: 5, comment: 'Great work' })
  })

  it('submitReview omits blank text instead of sending whitespace', async () => {
    let seenBody
    server.use(
      http.post('/api/v1/bookings/:bookingId/reviews', async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json(sampleReview, { status: 201 })
      }),
    )

    await submitReview(42, { rating: 4, reviewText: '   ' })

    expect(seenBody).toEqual({ rating: 4 })
  })

  it('fetchMyReview returns the review for a booking', async () => {
    server.use(
      http.get('/api/v1/bookings/:bookingId/review', () => HttpResponse.json(sampleReview)),
    )

    await expect(fetchMyReview(42)).resolves.toMatchObject({ id: 9, bookingId: 42 })
  })

  it('fetchProviderReviews passes paging params and returns the page', async () => {
    let seenUrl
    server.use(
      http.get('/api/v1/providers/:providerId/reviews', ({ request }) => {
        seenUrl = new URL(request.url)
        return HttpResponse.json({ items: [sampleReview], total: 1, page: 0, pageSize: 20 })
      }),
    )

    const result = await fetchProviderReviews(7)

    expect(seenUrl.searchParams.get('page')).toBe('0')
    expect(seenUrl.searchParams.get('pageSize')).toBe('20')
    expect(result.items).toHaveLength(1)
    expect(result.total).toBe(1)
  })

  it('fetchRatingSummary returns average + count (null average when none)', async () => {
    server.use(
      http.get('/api/v1/providers/:providerId/rating-summary', () =>
        HttpResponse.json({ averageRating: null, totalReviews: 0 }),
      ),
    )

    await expect(fetchRatingSummary(7)).resolves.toEqual({ averageRating: null, totalReviews: 0 })
  })

  it('respondToReview posts the trimmed response text', async () => {
    let seenBody
    server.use(
      http.post('/api/v1/providers/:providerId/reviews/:reviewId/response', async ({ request, params }) => {
        seenBody = await request.json()
        expect(params.providerId).toBe('7')
        expect(params.reviewId).toBe('9')
        return HttpResponse.json({
          id: 3,
          reviewId: 9,
          responseText: 'Thank you!',
          createdAt: '2026-12-20T11:00:00',
        })
      }),
    )

    const result = await respondToReview(7, 9, '  Thank you!  ')

    expect(seenBody).toEqual({ responseText: 'Thank you!' })
    expect(result.reviewId).toBe(9)
  })

  it('setReviewVisibility patches visibility', async () => {
    let seenBody
    server.use(
      http.patch('/api/v1/admin/reviews/:reviewId/visibility', async ({ request, params }) => {
        seenBody = await request.json()
        expect(params.reviewId).toBe('9')
        return HttpResponse.json({ ...sampleReview, visibility: 'HIDDEN' })
      }),
    )

    const result = await setReviewVisibility(9, 'HIDDEN')

    expect(seenBody).toEqual({ visibility: 'HIDDEN' })
    expect(result.visibility).toBe('HIDDEN')
  })
})
