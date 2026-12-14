import { http, HttpResponse } from 'msw'
import { filterListings, sortListings } from '../../utils/listingQuery.js'
import { catalogCategories, catalogListings } from './catalogData.js'

function getPageValue(value, fallback, maximum = Infinity) {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback
}

export const catalogHandlers = [
  http.get('/api/v1/categories', () => HttpResponse.json(catalogCategories)),
  http.get('/api/v1/search/services', ({ request }) => {
    const url = new URL(request.url)
    const filters = {
      q: url.searchParams.get('q') ?? '',
      location: url.searchParams.get('location') ?? '',
      category: url.searchParams.get('category') ?? '',
      type: url.searchParams.get('type') ?? '',
      pricing: url.searchParams.get('pricing') ?? '',
      booking: url.searchParams.get('booking') ?? '',
    }
    const sort = url.searchParams.get('sort') ?? 'recommended'
    const matching = sortListings(filterListings(catalogListings, filters), sort)
    const page = getPageValue(url.searchParams.get('page'), 1)
    const pageSize = getPageValue(url.searchParams.get('pageSize'), 12, 50)
    const start = (page - 1) * pageSize

    return HttpResponse.json({
      items: matching.slice(start, start + pageSize),
      total: matching.length,
      page,
      pageSize,
    })
  }),
  http.get('/api/v1/services/:slug', ({ params }) => {
    const listing = catalogListings.find((item) => item.slug === params.slug)
    if (!listing) {
      return HttpResponse.json({ message: 'Service not found.' }, { status: 404 })
    }
    return HttpResponse.json(listing)
  }),
]
