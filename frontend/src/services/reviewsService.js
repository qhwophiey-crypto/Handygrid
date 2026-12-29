import { apiClient } from './apiClient'

/**
 * Real reviews API client (backend ApiV1ReviewsController, Phase 1).
 * Replaces the localStorage demo in demoCatalogService for review reads
 * and submission. Contract: docs/reviews-api.md.
 *
 * @typedef {object} ReviewView
 * @property {number} id
 * @property {number} bookingId
 * @property {number} rating 1-5
 * @property {string | null} reviewText
 * @property {string | null} comment Mirrors reviewText (demo-compatible alias).
 * @property {string} visibility VISIBLE | HIDDEN | UNDER_REVIEW
 * @property {string} authorName
 * @property {string | null} locality
 * @property {string | null} createdAt ISO-8601
 * @property {{ responseText: string, createdAt: string | null } | null} [response]
 */

/**
 * Submit the (single) review for a completed booking you own.
 * @param {number} bookingId
 * @param {{ rating: number, reviewText?: string }} payload
 * @returns {Promise<ReviewView>} 201 body (errors normalised by apiClient).
 */
export async function submitReview(bookingId, { rating, reviewText }) {
  const { data } = await apiClient.post(`/bookings/${bookingId}/reviews`, {
    rating,
    reviewText: reviewText?.trim() ? reviewText.trim() : undefined,
  })
  return data
}

/**
 * Fetch your review for a booking (participants only).
 * @param {number} bookingId
 * @returns {Promise<ReviewView>} Rejects with 404 when none exists yet.
 */
export async function fetchMyReview(bookingId) {
  const { data } = await apiClient.get(`/bookings/${bookingId}/review`)
  return data
}

/**
 * Public, paged list of a provider's VISIBLE reviews.
 * @param {number} providerUserId A provider's USER id (not profile id).
 * @param {{ page?: number, pageSize?: number, signal?: AbortSignal }} [options]
 * @returns {Promise<{ items: ReviewView[], total: number, page: number, pageSize: number }>}
 */
export async function fetchProviderReviews(providerUserId, options = {}) {
  const { data } = await apiClient.get(`/providers/${providerUserId}/reviews`, {
    params: { page: options.page ?? 0, pageSize: options.pageSize ?? 20 },
    signal: options.signal,
  })
  return data
}

/**
 * Aggregate rating for a provider (null average when no reviews yet).
 * @param {number} providerUserId
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ averageRating: number | null, totalReviews: number }>}
 */
export async function fetchRatingSummary(providerUserId, options = {}) {
  const { data } = await apiClient.get(`/providers/${providerUserId}/rating-summary`, {
    signal: options.signal,
  })
  return data
}

/**
 * Provider reply to one of their reviews (create-or-replace).
 * @param {number} providerUserId
 * @param {number} reviewId
 * @param {string} responseText
 * @returns {Promise<{ id: number, reviewId: number, responseText: string, createdAt: string | null }>}
 */
export async function respondToReview(providerUserId, reviewId, responseText) {
  const { data } = await apiClient.post(
    `/providers/${providerUserId}/reviews/${reviewId}/response`,
    { responseText: responseText.trim() },
  )
  return data
}

/**
 * Admin moderation: set a review's visibility.
 * @param {number} reviewId
 * @param {'VISIBLE' | 'HIDDEN' | 'UNDER_REVIEW'} visibility
 * @returns {Promise<ReviewView>}
 */
export async function setReviewVisibility(reviewId, visibility) {
  const { data } = await apiClient.patch(`/admin/reviews/${reviewId}/visibility`, { visibility })
  return data
}
