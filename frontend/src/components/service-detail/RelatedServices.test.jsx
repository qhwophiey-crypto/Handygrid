import { act, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import * as catalogService from '../../services/catalogService'
import RelatedServices from './RelatedServices'

// Seam: related services come from the existing public search endpoint by
// category, exclude the service currently being viewed, and vanish quietly
// when there is nothing real to show.

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())

const searchItems = [
  {
    id: '1',
    slug: 'current-service',
    title: 'Current service',
    summary: 'The one already open.',
    providerName: 'Ama Repairs',
    location: 'Takoradi',
    categorySlug: 'home-services',
    pricing: { type: 'FIXED', amount: 120 },
    bookingType: 'INSTANT',
  },
  {
    id: '2',
    slug: 'drain-cleaning',
    title: 'Drain cleaning',
    summary: 'Clear blocked drains fast.',
    providerName: 'Ama Repairs',
    location: 'Takoradi',
    categorySlug: 'home-services',
    pricing: { type: 'FIXED', amount: 200 },
    bookingType: 'INSTANT',
  },
  {
    id: '3',
    slug: 'tap-replacement',
    title: 'Tap replacement',
    summary: 'Swap old taps for new fittings.',
    providerName: 'Kojo Plumbing',
    location: 'Sekondi',
    categorySlug: 'home-services',
    pricing: { type: 'FIXED', amount: 150 },
    bookingType: 'REQUEST',
  },
]

describe('RelatedServices', () => {
  it('renders other services in the same category and excludes the current slug', async () => {
    let seenCategory = null
    let seenPageSize = null
    server.use(
      http.get('/api/v1/search/services', ({ request }) => {
        const url = new URL(request.url)
        seenCategory = url.searchParams.get('category')
        seenPageSize = url.searchParams.get('pageSize')
        return HttpResponse.json({
          items: searchItems,
          total: searchItems.length,
          page: 1,
          pageSize: 6,
        })
      }),
    )

    render(
      <MemoryRouter>
        <RelatedServices categorySlug="home-services" currentSlug="current-service" />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Related services' }),
    ).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Drain cleaning' })).toHaveAttribute(
      'href',
      '/services/drain-cleaning',
    )
    expect(screen.getByRole('link', { name: 'Tap replacement' })).toHaveAttribute(
      'href',
      '/services/tap-replacement',
    )
    expect(screen.queryByRole('link', { name: 'Current service' })).not.toBeInTheDocument()
    expect(seenCategory).toBe('home-services')
    expect(seenPageSize).toBe('6')
  })

  it('shows at most four related services', async () => {
    const many = Array.from({ length: 5 }, (_, index) => ({
      ...searchItems[1],
      id: `more-${index + 1}`,
      slug: `more-service-${index + 1}`,
      title: `More service ${index + 1}`,
    }))
    server.use(
      http.get('/api/v1/search/services', () =>
        HttpResponse.json({
          items: [searchItems[0], ...many],
          total: many.length + 1,
          page: 1,
          pageSize: 6,
        }),
      ),
    )

    render(
      <MemoryRouter>
        <RelatedServices categorySlug="home-services" currentSlug="current-service" />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Related services' }),
    ).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(4)
    expect(links.map((link) => link.textContent)).toEqual([
      'More service 1',
      'More service 2',
      'More service 3',
      'More service 4',
    ])
  })

  it('hides the section when the related search request fails', async () => {
    server.use(
      http.get('/api/v1/search/services', () =>
        HttpResponse.json({ code: 'HTTP_500', detail: 'Search is down.' }, { status: 500 }),
      ),
    )

    const { container } = render(
      <MemoryRouter>
        <RelatedServices categorySlug="home-services" currentSlug="current-service" />
      </MemoryRouter>,
    )

    expect(screen.getByRole('status')).toBeInTheDocument()
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('hides the section when there are no other services to show', async () => {
    server.use(
      http.get('/api/v1/search/services', () =>
        HttpResponse.json({ items: [searchItems[0]], total: 1, page: 1, pageSize: 6 }),
      ),
    )

    const { container } = render(
      <MemoryRouter>
        <RelatedServices categorySlug="home-services" currentSlug="current-service" />
      </MemoryRouter>,
    )

    expect(screen.getByRole('status')).toBeInTheDocument()
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('renders nothing and makes no request without a category slug', async () => {
    const searchSpy = vi.spyOn(catalogService, 'searchServices')

    const { container } = render(
      <MemoryRouter>
        <RelatedServices categorySlug="" currentSlug="current-service" />
      </MemoryRouter>,
    )

    await act(async () => {
      await Promise.resolve()
    })
    expect(container).toBeEmptyDOMElement()
    expect(searchSpy).not.toHaveBeenCalled()
  })

  it('passes an abort signal and cancels the related search on unmount', () => {
    let seenOptions
    vi.spyOn(catalogService, 'searchServices').mockImplementation((filters, options = {}) => {
      seenOptions = options
      return new Promise(() => {})
    })

    const { unmount } = render(
      <MemoryRouter>
        <RelatedServices categorySlug="home-services" currentSlug="current-service" />
      </MemoryRouter>,
    )

    expect(catalogService.searchServices).toHaveBeenCalledWith(
      { category: 'home-services' },
      expect.objectContaining({ pageSize: 6 }),
    )
    expect(seenOptions?.signal).toBeDefined()
    expect(seenOptions.signal.aborted).toBe(false)

    unmount()

    expect(seenOptions.signal.aborted).toBe(true)
  })
})
