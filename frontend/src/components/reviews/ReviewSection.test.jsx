import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import ReviewSection from './ReviewSection'

// Seam: the reviews display + submit section against per-test MSW handlers
// (same pattern as catalogService.test.js) — pinning summary/list rendering,
// empty/error states, the no-booking explanation, and the submit flow.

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
  response: { responseText: 'Thank you!', createdAt: '2026-12-20T11:00:00' },
}

function stubReviews({ summary = { averageRating: 4.5, totalReviews: 2 }, items = [sampleReview] } = {}) {
  server.use(
    http.get('/api/v1/providers/:providerId/rating-summary', () => HttpResponse.json(summary)),
    http.get('/api/v1/providers/:providerId/reviews', () =>
      HttpResponse.json({ items, total: items.length, page: 0, pageSize: 20 }),
    ),
  )
}

const signedInUser = { publicId: 'u-1', email: 'ama@test.gh', roles: ['CUSTOMER'] }

describe('ReviewSection', () => {
  it('renders the summary, review text and provider response', async () => {
    stubReviews()

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} />)

    expect(await screen.findByText(/4\.5 average/)).toBeInTheDocument()
    expect(screen.getByText(/Great work/)).toBeInTheDocument()
    expect(screen.getByText(/Provider response:/)).toBeInTheDocument()
    expect(screen.getByText(/Thank you!/)).toBeInTheDocument()
  })

  it('renders the honest empty state when there are no reviews', async () => {
    stubReviews({ summary: { averageRating: null, totalReviews: 0 }, items: [] })

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} />)

    expect(await screen.findByText('No verified reviews yet.')).toBeInTheDocument()
    expect(screen.getByText('No reviews yet')).toBeInTheDocument()
  })

  it('renders a load error without demo fallbacks', async () => {
    server.use(
      http.get('/api/v1/providers/:providerId/rating-summary', () =>
        HttpResponse.json({ code: 'HTTP_500', detail: 'boom' }, { status: 500 }),
      ),
      http.get('/api/v1/providers/:providerId/reviews', () =>
        HttpResponse.json({ code: 'HTTP_500', detail: 'boom' }, { status: 500 }),
      ),
    )

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(/boom/i)
  })

  it('shows the completed-booking explanation instead of a form when no booking is selected', async () => {
    stubReviews()

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} />)

    expect(
      await screen.findByText(/You can review after a completed booking/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Post Review/i })).not.toBeInTheDocument()
  })

  it('shows the sign-in explanation for anonymous viewers', async () => {
    stubReviews()

    render(<ReviewSection providerUserId={7} currentUser={null} bookingId={42} />)

    expect(
      await screen.findByText(/Sign in to review a provider/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Post Review/i })).not.toBeInTheDocument()
  })

  it('submits via the booking-bound form and prepends the created review', async () => {
    stubReviews({ summary: { averageRating: 5, totalReviews: 1 }, items: [sampleReview] })
    const created = { ...sampleReview, id: 10, reviewText: 'Lovely job', comment: 'Lovely job', response: null }
    let seenBody
    server.use(
      http.post('/api/v1/bookings/:bookingId/reviews', async ({ request, params }) => {
        seenBody = await request.json()
        expect(params.bookingId).toBe('42')
        return HttpResponse.json(created, { status: 201 })
      }),
    )

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} bookingId={42} />)

    const textarea = await screen.findByPlaceholderText(/Share your experience/)
    await userEvent.type(textarea, 'Lovely job')
    await userEvent.click(screen.getByRole('button', { name: /Post Review/i }))

    await waitFor(() => expect(screen.getByText(/Lovely job/)).toBeInTheDocument())
    expect(seenBody).toEqual({ rating: 5, reviewText: 'Lovely job' })
    expect(screen.getByText(/Your verified review has been saved/)).toBeInTheDocument()
  })

  it('surfaces the API error message when submission fails', async () => {
    stubReviews({ summary: { averageRating: null, totalReviews: 0 }, items: [] })
    server.use(
      http.post('/api/v1/bookings/:bookingId/reviews', () =>
        HttpResponse.json(
          { code: 'ALREADY_REVIEWED', detail: 'This booking already has a review.' },
          { status: 409 },
        ),
      ),
    )

    render(<ReviewSection providerUserId={7} currentUser={signedInUser} bookingId={42} />)

    const textarea = await screen.findByPlaceholderText(/Share your experience/)
    await userEvent.type(textarea, 'Another take')
    await userEvent.click(screen.getByRole('button', { name: /Post Review/i }))

    expect(
      await screen.findByText(/already has a review/),
    ).toBeInTheDocument()
  })

  it('renders the connected-provider placeholder when no provider id is known', () => {
    render(<ReviewSection providerUserId={undefined} currentUser={signedInUser} />)

    expect(
      screen.getByText(/Reviews will appear here once this provider is connected/),
    ).toBeInTheDocument()
  })
})
