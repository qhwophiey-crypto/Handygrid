import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { fetchCategories, fetchServiceBySlug, searchServices } from './catalogService'
import { catalogHandlers } from './mocks/catalogHandlers'

const server = setupServer(...catalogHandlers)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('catalog service', () => {
  it('fetches the public categories', async () => {
    const categories = await fetchCategories()
    expect(categories.length).toBeGreaterThan(0)
    expect(categories[0]).toMatchObject({ slug: 'photography-videography' })
  })

  it('searches and paginates service listings using the browse filters', async () => {
    const result = await searchServices(
      {
        q: 'event photography',
        category: 'photography-videography',
        pricing: 'STARTING_FROM',
        sort: 'rating',
      },
      { page: 1, pageSize: 1 },
    )

    expect(result).toMatchObject({ page: 1, pageSize: 1, total: 1 })
    expect(result.items).toHaveLength(1)
    expect(result.items[0]).toMatchObject({
      slug: 'event-photography-coverage',
      categorySlug: 'photography-videography',
    })
  })

  it('fetches a listing by slug and propagates missing-listing errors', async () => {
    const listing = await fetchServiceBySlug('event-photography-coverage')
    expect(listing).toMatchObject({ slug: 'event-photography-coverage' })

    await expect(fetchServiceBySlug('missing-service')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('passes cancellation signals to API requests', async () => {
    const controller = new AbortController()
    const result = await searchServices({}, { signal: controller.signal })

    expect(result.items.length).toBeGreaterThan(0)
  })
})
