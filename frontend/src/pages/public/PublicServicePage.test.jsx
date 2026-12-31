import { beforeEach, afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import PublicServicePage from './PublicServicePage'

// Seam: the redesigned public service detail page against the real API
// contracts (catalog detail, categories, public reviews, related search).
// Pins enriched content, honest fallbacks, booking destinations and states.

const authState = vi.hoisted(() => ({ value: { status: 'unauthenticated', user: null } }))

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => authState.value,
}))

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const categories = [
  {
    id: 3,
    slug: 'plumbing-electrical',
    name: 'Plumbing and electrical',
    image: null,
    icon: 'wrench-adjustable',
  },
]

const baseListing = {
  id: '12',
  slug: 'leak-repair',
  categorySlug: 'plumbing-electrical',
  title: 'Emergency leak repair',
  providerName: 'Ama Repairs',
  providerUserId: 7,
  providerType: 'BUSINESS',
  providerHeadline: 'Same-day plumbing',
  providerBiography: 'Trusted local team serving Takoradi for over eight years.',
  providerBusinessName: 'Ama Repairs Ltd',
  providerYearsExperience: 8,
  providerCompletedJobs: 40,
  location: 'Takoradi',
  area: 'Anaji',
  summary: 'Fast leak repair for homes and small businesses.',
  description:
    'We trace leaks, replace damaged fittings and restore water supply the same day.',
  included: ['Leak diagnosis', 'Pipe and fitting repair', 'Clean-up after work'],
  pricing: { type: 'FIXED', amount: 250 },
  bookingType: 'INSTANT',
  rating: 4.8,
  reviewCount: 12,
}

const relatedListing = {
  id: '13',
  slug: 'drain-cleaning',
  categorySlug: 'plumbing-electrical',
  title: 'Drain cleaning',
  providerName: 'Kojo Plumbing',
  providerType: 'INDIVIDUAL',
  location: 'Sekondi',
  area: '',
  summary: 'Clear blocked drains without damaging pipes.',
  pricing: { type: 'FIXED', amount: 180 },
  bookingType: 'REQUEST',
  rating: null,
  reviewCount: 0,
}

const reviewItems = [
  {
    id: 31,
    bookingId: 99,
    rating: 5,
    reviewText: 'Arrived on time and fixed the burst pipe quickly.',
    authorName: 'Kojo Asare',
    locality: 'Takoradi',
    createdAt: '2026-12-22T10:00:00',
    response: null,
  },
]

function stubApi(listing = baseListing) {
  server.use(
    http.get('/api/v1/categories', () => HttpResponse.json(categories)),
    http.get('/api/v1/services/:slug', () => HttpResponse.json(listing)),
    http.get('/api/v1/providers/:providerId/rating-summary', () =>
      HttpResponse.json({ averageRating: 4.8, totalReviews: 12 }),
    ),
    http.get('/api/v1/providers/:providerId/reviews', () =>
      HttpResponse.json({ items: reviewItems, total: reviewItems.length, page: 0, pageSize: 6 }),
    ),
    http.get('/api/v1/search/services', () =>
      HttpResponse.json({
        items: [listing, relatedListing],
        total: 2,
        page: 1,
        pageSize: 6,
      }),
    ),
  )
}

function renderPage(initialEntry = '/services/leak-repair') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/services/:slug" element={<PublicServicePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  authState.value = { status: 'unauthenticated', user: null }
})

describe('PublicServicePage', () => {
  it('renders the enriched service detail, provider, reviews and related services', async () => {
    stubApi()

    renderPage()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Emergency leak repair' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to services/ })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(screen.getByText('Plumbing and electrical')).toBeInTheDocument()
    expect(screen.getByText('Fast leak repair for homes and small businesses.')).toBeInTheDocument()
    expect(
      screen.getByText(
        'We trace leaks, replace damaged fittings and restore water supply the same day.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Leak diagnosis')).toBeInTheDocument()
    expect(screen.getByText('Pipe and fitting repair')).toBeInTheDocument()
    expect(screen.getByText('Clean-up after work')).toBeInTheDocument()

    const providerRegion = screen.getByRole('region', { name: 'Meet your provider' })
    expect(
      within(providerRegion).getByRole('heading', { name: 'Ama Repairs' }),
    ).toBeInTheDocument()
    expect(within(providerRegion).getByText('Same-day plumbing')).toBeInTheDocument()
    expect(within(providerRegion).getByText('Ama Repairs Ltd')).toBeInTheDocument()
    expect(within(providerRegion).getByText('8 years experience')).toBeInTheDocument()
    expect(within(providerRegion).getByText('40 jobs completed')).toBeInTheDocument()
    expect(
      within(providerRegion).getByLabelText('Rated 4.8 out of 5 from 12 reviews'),
    ).toBeInTheDocument()
    expect(
      within(providerRegion).getByText(
        'Trusted local team serving Takoradi for over eight years.',
      ),
    ).toBeInTheDocument()

    const booking = screen.getByRole('complementary', { name: 'Booking' })
    expect(within(booking).getByText(/250/)).toBeInTheDocument()
    expect(within(booking).getByText('Instant booking')).toBeInTheDocument()
    expect(within(booking).getByText('Verified local providers')).toBeInTheDocument()
    expect(within(booking).getByText('Secure in-app payments')).toBeInTheDocument()
    expect(within(booking).getByText('Support when you need it')).toBeInTheDocument()
    expect(within(booking).getByRole('link', { name: 'Compare other services' })).toHaveAttribute(
      'href',
      '/services',
    )

    expect(
      await screen.findByRole('heading', { name: 'Provider reviews' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Arrived on time and fixed the burst pipe quickly.'),
    ).toBeInTheDocument()
    const reviewsRegion = screen.getByRole('region', { name: 'Provider reviews' })
    expect(within(reviewsRegion).getByText('4.8 average')).toBeInTheDocument()
    expect(within(reviewsRegion).getByText('12 reviews')).toBeInTheDocument()

    expect(await screen.findByRole('heading', { name: 'Related services' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Drain cleaning' })).toHaveAttribute(
      'href',
      '/services/drain-cleaning',
    )
    expect(screen.queryByRole('link', { name: 'Emergency leak repair' })).not.toBeInTheDocument()
  })

  it('sends guests to login with a return path to this service', async () => {
    stubApi()

    renderPage()

    expect(await screen.findByRole('link', { name: 'Book' })).toHaveAttribute(
      'href',
      '/auth/login?returnTo=/services/leak-repair',
    )
  })

  it('keeps the signed-in Book destination unchanged', async () => {
    authState.value = {
      status: 'authenticated',
      user: { publicId: 'u-1', email: 'customer@example.com', roles: ['CUSTOMER'] },
    }
    stubApi()

    renderPage()

    expect(await screen.findByRole('link', { name: 'Book' })).toHaveAttribute(
      'href',
      '/dashboard/customers',
    )
  })

  it('disables Book while auth is still restoring', async () => {
    authState.value = { status: 'restoring', user: null }
    stubApi()

    renderPage()

    const button = await screen.findByRole('button', { name: 'Book' })
    expect(button).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Book' })).not.toBeInTheDocument()
  })

  it('shows a busy loading state before the service arrives', async () => {
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    stubApi()
    server.use(
      http.get('/api/v1/services/:slug', async () => {
        await gate
        return HttpResponse.json(baseListing)
      }),
    )

    renderPage()

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()

    release()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Emergency leak repair' }),
    ).toBeInTheDocument()
  })

  it('renders a designed not-found state with a way back to services', async () => {
    stubApi()
    server.use(
      http.get('/api/v1/services/:slug', () =>
        HttpResponse.json({ code: 'NOT_FOUND', detail: 'Service not found.' }, { status: 404 }),
      ),
    )

    renderPage('/services/missing-service')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Service not found' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse services' })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows the API error and retries the service request', async () => {
    let calls = 0
    stubApi()
    server.use(
      http.get('/api/v1/services/:slug', () => {
        calls += 1
        if (calls === 1) {
          return HttpResponse.json(
            { code: 'HTTP_500', detail: 'Catalog is temporarily unavailable.' },
            { status: 500 },
          )
        }
        return HttpResponse.json(baseListing)
      }),
    )

    renderPage()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'We could not load this service' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Catalog is temporarily unavailable.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Emergency leak repair' }),
    ).toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('handles a listing with missing provider fields without inventing a rating', async () => {
    stubApi({
      ...baseListing,
      providerName: null,
      providerType: null,
      providerHeadline: null,
      providerBiography: null,
      providerBusinessName: null,
      providerYearsExperience: null,
      providerCompletedJobs: null,
      providerUserId: null,
      location: null,
      area: '',
      rating: null,
      reviewCount: 0,
      included: [],
    })

    renderPage()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Emergency leak repair' }),
    ).toBeInTheDocument()
    const providerRegion = screen.getByRole('region', { name: 'Meet your provider' })
    expect(
      within(providerRegion).getByRole('heading', { name: 'HandyGrid Provider' }),
    ).toBeInTheDocument()
    expect(within(providerRegion).getByText('Ghana')).toBeInTheDocument()
    expect(within(providerRegion).queryByLabelText(/Rated/)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Provider reviews' })).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Book' })).toBeInTheDocument()
  })

  it('keeps long titles and provider headlines fully rendered with the Book action present', async () => {
    const longTitle =
      'Comprehensive emergency plumbing, pipe replacement and water damage restoration for homes and small businesses across Takoradi'
    const longHeadline =
      'Certified plumbing team handling urgent leaks, full pipe replacements and same-day water restoration across the twin city'
    stubApi({
      ...baseListing,
      title: longTitle,
      providerHeadline: longHeadline,
    })

    renderPage()

    expect(
      await screen.findByRole('heading', { level: 1, name: longTitle }),
    ).toBeInTheDocument()
    expect(screen.getByText(longHeadline)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Book' })).toHaveAttribute(
        'href',
        '/auth/login?returnTo=/services/leak-repair',
      ),
    )
  })
})
