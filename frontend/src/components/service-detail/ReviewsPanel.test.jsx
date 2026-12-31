import { act, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import ReviewsPanel from './ReviewsPanel'

// Seam: the public provider reviews panel reads the existing public reviews
// API. It must render real summary + visible reviews, be honest when empty or
// failing, and never make a request without a provider user id.

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const sampleReviews = [
  {
    id: 9,
    bookingId: 42,
    rating: 5,
    reviewText: 'Fixed the leak quickly and left the kitchen spotless.',
    authorName: 'Ama Mensah',
    locality: 'Takoradi',
    createdAt: '2026-12-20T10:00:00',
    response: { responseText: 'Thank you for having us.', createdAt: '2026-12-20T11:00:00' },
  },
  {
    id: 10,
    bookingId: 43,
    rating: 4,
    reviewText: 'Clear pricing and arrived on time.',
    authorName: 'Kojo Asare',
    locality: 'Sekondi',
    createdAt: '2026-12-21T09:30:00',
    response: null,
  },
]

function stubReviews({
  summary = { averageRating: 4.5, totalReviews: 2 },
  items = sampleReviews,
} = {}) {
  server.use(
    http.get('/api/v1/providers/:providerId/rating-summary', () => HttpResponse.json(summary)),
    http.get('/api/v1/providers/:providerId/reviews', () =>
      HttpResponse.json({ items, total: items.length, page: 0, pageSize: 20 }),
    ),
  )
}

describe('ReviewsPanel', () => {
  it('renders the provider review summary and visible reviews', async () => {
    stubReviews()

    render(<ReviewsPanel providerUserId={7} />)

    expect(
      await screen.findByRole('heading', { name: 'Provider reviews' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('4.5 average')).toBeInTheDocument()
    expect(screen.getByText('2 reviews')).toBeInTheDocument()

    expect(screen.getByText('Ama Mensah')).toBeInTheDocument()
    expect(screen.getByText('Fixed the leak quickly and left the kitchen spotless.')).toBeInTheDocument()
    expect(screen.getByText('5.0')).toBeInTheDocument()
    expect(screen.getByText('Kojo Asare')).toBeInTheDocument()
    expect(screen.getByText('Clear pricing and arrived on time.')).toBeInTheDocument()
    expect(screen.getByText('4.0')).toBeInTheDocument()
    expect(screen.getByText('Thank you for having us.')).toBeInTheDocument()
  })

  it('renders an honest empty state when the provider has no reviews', async () => {
    stubReviews({ summary: { averageRating: null, totalReviews: 0 }, items: [] })

    render(<ReviewsPanel providerUserId={7} />)

    expect(
      await screen.findByRole('heading', { name: 'Provider reviews' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('No reviews yet')).toBeInTheDocument()
    expect(screen.getByText('No verified reviews yet.')).toBeInTheDocument()
  })

  it('renders an alert with the API detail when reviews fail to load', async () => {
    server.use(
      http.get('/api/v1/providers/:providerId/rating-summary', () =>
        HttpResponse.json(
          { code: 'HTTP_500', detail: 'Reviews are unavailable right now.' },
          { status: 500 },
        ),
      ),
      http.get('/api/v1/providers/:providerId/reviews', () =>
        HttpResponse.json(
          { code: 'HTTP_500', detail: 'Reviews are unavailable right now.' },
          { status: 500 },
        ),
      ),
    )

    render(<ReviewsPanel providerUserId={7} />)

    expect(
      screen.getByRole('heading', { name: 'Provider reviews' }),
    ).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reviews are unavailable right now.',
    )
  })

  it('renders nothing and makes no request without a provider user id', async () => {
    let requested = false
    server.use(
      http.get('/api/v1/providers/:providerId/rating-summary', () => {
        requested = true
        return HttpResponse.json({ averageRating: 5, totalReviews: 1 })
      }),
      http.get('/api/v1/providers/:providerId/reviews', () => {
        requested = true
        return HttpResponse.json({ items: [], total: 0, page: 0, pageSize: 20 })
      }),
    )

    const { container } = render(<ReviewsPanel providerUserId={null} />)

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25))
    })
    expect(container).toBeEmptyDOMElement()
    expect(requested).toBe(false)
  })
})
