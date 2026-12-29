import { useEffect, useState } from 'react'
import {
  fetchProviderReviews,
  fetchRatingSummary,
  submitReview,
} from '../../services/reviewsService'

/**
 * Real reviews section (Phase 1 frontend): summary + paged VISIBLE
 * reviews for a provider, plus a submit form bound to a specific
 * completed booking when one is supplied. No demo data: empty and
 * error states are rendered honestly.
 *
 * @param {object} props
 * @param {number} [props.providerUserId] Provider USER id (API convention).
 * @param {object | null} [props.currentUser] Signed-in user, if any.
 * @param {number} [props.bookingId] Completed booking to review, if selected.
 * @param {() => void} [props.onReviewSubmitted] Called after a successful submit.
 */
export default function ReviewSection({ providerUserId, currentUser, bookingId, onReviewSubmitted }) {
  const [summary, setSummary] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState('')

  useEffect(() => {
    if (!providerUserId) {
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    ;(async () => {
      try {
        const [summaryData, page] = await Promise.all([
          fetchRatingSummary(providerUserId, { signal: controller.signal }),
          fetchProviderReviews(providerUserId, { signal: controller.signal }),
        ])
        setSummary(summaryData)
        setReviews(page.items ?? [])
      } catch (error) {
        if (error?.code !== 'REQUEST_CANCELLED') {
          setLoadError(error.message || 'Could not load reviews right now.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [providerUserId])

  async function handleSubmit(event) {
    event.preventDefault()
    if (!bookingId) return
    if (text.trim().length < 5) {
      setSubmitStatus('Please enter at least 5 characters for your review.')
      return
    }
    setSubmitting(true)
    setSubmitStatus('')
    try {
      const created = await submitReview(bookingId, { rating, reviewText: text.trim() })
      setReviews((list) => [created, ...list])
      setSummary((current) => {
        const total = (current?.totalReviews ?? 0) + 1
        const previousAverage = current?.averageRating ?? 0
        return {
          averageRating:
            Math.round(((previousAverage * (total - 1) + rating) / total) * 100) / 100,
          totalReviews: total,
        }
      })
      setText('')
      setSubmitStatus('Your verified review has been saved.')
      onReviewSubmitted?.()
    } catch (error) {
      setSubmitStatus(error.message || 'Could not save your review right now.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!providerUserId) {
    return (
      <p className="small text-secondary mb-0">
        Reviews will appear here once this provider is connected.
      </p>
    )
  }

  return (
    <div>
      {summary ? (
        <p className="small text-hg-navy mb-2">
          {summary.averageRating == null
            ? 'No reviews yet'
            : `${Number(summary.averageRating).toFixed(1)} average · ${summary.totalReviews} review${summary.totalReviews === 1 ? '' : 's'}`}
        </p>
      ) : null}

      {loading ? (
        <p className="small text-secondary mb-0">Loading reviews…</p>
      ) : loadError ? (
        <p className="small text-danger mb-0" role="alert">{loadError}</p>
      ) : reviews.length === 0 ? (
        <p className="small text-secondary mb-0">No verified reviews yet.</p>
      ) : (
        <div className="d-flex flex-column gap-2">
          {reviews.map((review) => (
            <div key={review.id} className="p-3 rounded-3 bg-hg-soft border border-hg-blue">
              <div className="d-flex align-items-center justify-content-between gap-2 small">
                <span className="fw-semibold text-hg-navy">
                  {review.authorName} · {review.locality || ''}
                </span>
                <span className="text-hg-blue fw-semibold tabular-nums">
                  {review.rating}.0 ★
                </span>
              </div>
              {review.reviewText ? (
                <p className="mt-1 small text-body mb-0">{review.reviewText}</p>
              ) : null}
              {review.response ? (
                <div className="mt-2 small border-start border-3 ps-2">
                  <span className="fw-semibold text-hg-navy">Provider response: </span>
                  {review.response.responseText}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {currentUser && bookingId ? (
        <form onSubmit={handleSubmit} className="mt-3 p-3 rounded-3 border">
          <p className="small fw-semibold text-hg-navy mb-2">Leave a Review</p>
          <div className="row g-2 mb-2">
            <div className="col-6">
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                aria-label="Rating"
                className="form-select form-select-sm"
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Good</option>
                <option value={3}>3 Stars — Fair</option>
                <option value={2}>2 Stars — Poor</option>
                <option value={1}>1 Star — Bad</option>
              </select>
            </div>
          </div>
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your experience with this specialist..."
            className="form-control form-control-sm mb-2"
          />
          {submitStatus ? <p className="small text-hg-blue mb-2">{submitStatus}</p> : null}
          <button type="submit" disabled={submitting} className="btn btn-sm hg-btn-primary">
            {submitting ? 'Posting...' : 'Post Review'}
          </button>
        </form>
      ) : currentUser ? (
        <p className="small text-secondary mt-3 mb-0">
          You can review after a completed booking with this provider.
        </p>
      ) : (
        <p className="small text-secondary mt-3 mb-0">
          Sign in to review a provider after a completed booking.
        </p>
      )}
    </div>
  )
}
