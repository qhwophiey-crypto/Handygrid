import { useEffect, useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import {
  fetchProviderReviews,
  fetchRatingSummary,
  respondToReview,
} from '../../../services/reviewsService'

/**
 * Provider portal: reviews received for my services, with reply.
 * Real API only (no demo data): /api/v1/providers/{userId}/reviews.
 */
export default function ReviewsPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [drafts, setDrafts] = useState({})
  const [statusByReview, setStatusByReview] = useState({})

  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    ;(async () => {
      try {
        const [summaryData, page] = await Promise.all([
          fetchRatingSummary(user.id, { signal: controller.signal }),
          fetchProviderReviews(user.id, { signal: controller.signal }),
        ])
        setSummary(summaryData)
        setReviews(page.items ?? [])
      } catch (error) {
        if (error?.code !== 'REQUEST_CANCELLED') {
          setLoadError(error.message || 'Could not load your reviews right now.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [user])

  async function handleRespond(reviewId) {
    const text = (drafts[reviewId] ?? '').trim()
    if (!text) {
      setStatusByReview((s) => ({ ...s, [reviewId]: 'Write a response first.' }))
      return
    }
    setStatusByReview((s) => ({ ...s, [reviewId]: 'Sending…' }))
    try {
      const saved = await respondToReview(user.id, reviewId, text)
      setReviews((list) =>
        list.map((r) =>
          r.id === reviewId
            ? { ...r, response: { responseText: saved.responseText, createdAt: saved.createdAt } }
            : r,
        ),
      )
      setDrafts((d) => ({ ...d, [reviewId]: '' }))
      setStatusByReview((s) => ({ ...s, [reviewId]: 'Response saved.' }))
    } catch (error) {
      setStatusByReview((s) => ({
        ...s,
        [reviewId]: error.message || 'Could not save your response.',
      }))
    }
  }

  return (
    <main className="container py-4">
      <h1 className="h4 fw-bold text-hg-navy mb-1">Reviews</h1>
      <p className="small text-secondary mb-3">
        {summary?.averageRating == null
          ? 'No ratings yet — completed jobs will collect reviews here.'
          : `${Number(summary.averageRating).toFixed(1)} average · ${summary.totalReviews} reviews`}
      </p>

      {loading ? (
        <p className="text-secondary">Loading your reviews…</p>
      ) : loadError ? (
        <p className="text-danger" role="alert">{loadError}</p>
      ) : reviews.length === 0 ? (
        <p className="text-secondary">No reviews yet.</p>
      ) : (
        <div className="d-flex flex-column gap-3">
          {reviews.map((review) => (
            <article key={review.id} className="card">
              <div className="card-body">
                <div className="d-flex justify-content-between gap-2 small">
                  <span className="fw-semibold text-hg-navy">
                    {review.authorName} · {review.locality || ''}
                  </span>
                  <span className="text-hg-blue fw-semibold tabular-nums">
                    {review.rating}.0 ★
                  </span>
                </div>
                {review.reviewText ? (
                  <p className="mt-2 mb-2">{review.reviewText}</p>
                ) : null}
                {review.response ? (
                  <div className="mt-2 small border-start border-3 ps-2">
                    <span className="fw-semibold text-hg-navy">Your response: </span>
                    {review.response.responseText}
                  </div>
                ) : (
                  <div className="mt-2">
                    <label className="form-label small" htmlFor={`respond-${review.id}`}>
                      Respond to this review
                    </label>
                    <textarea
                      id={`respond-${review.id}`}
                      rows={2}
                      className="form-control form-control-sm mb-2"
                      value={drafts[review.id] ?? ''}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [review.id]: e.target.value }))
                      }
                      placeholder="Thank the customer and address any concerns…"
                    />
                    <button
                      type="button"
                      className="btn btn-sm hg-btn-primary"
                      onClick={() => handleRespond(review.id)}
                    >
                      Save response
                    </button>
                    {statusByReview[review.id] ? (
                      <span className="small text-hg-blue ms-2">{statusByReview[review.id]}</span>
                    ) : null}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
