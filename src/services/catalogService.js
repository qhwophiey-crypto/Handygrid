import { apiClient } from './apiClient'

/**
 * Search result page returned by GET /search/services.
 * @typedef {{ items: object[], total: number, page: number, pageSize: number }} ServiceSearchResult
 */

/** GET /categories: public service-category directory. */
export async function fetchCategories(options = {}) {
  const { data } = await apiClient.get('/categories', { signal: options.signal })
  return data
}

/**
 * GET /search/services: filters and sort match the public browse URL contract.
 * @param {object} filters Search, location, category, provider, pricing, booking and sort filters.
 * @param {{ page?: number, pageSize?: number, signal?: AbortSignal }} [options]
 * @returns {Promise<ServiceSearchResult>}
 */
export async function searchServices(filters = {}, options = {}) {
  const { data } = await apiClient.get('/search/services', {
    params: {
      ...filters,
      page: options.page,
      pageSize: options.pageSize,
    },
    signal: options.signal,
  })
  return data
}

/** GET /services/{slug}: a public listing detail. */
export async function fetchServiceBySlug(slug, options = {}) {
  const { data } = await apiClient.get(`/services/${encodeURIComponent(slug)}`, {
    signal: options.signal,
  })
  return data
}
