import { useEffect, useId, useState } from 'react'
import { Star } from '../common/LucideIcons.jsx'
import {
  fetchProviderReviews,
  fetchRatingSummary,
} from '../../services/reviewsService'

/**
 * Public provider reviews panel for the v7 service detail page.
 * Reads the real public reviews API, keeps loading/empty/error states honest,
 * and renders nothing when the service has no connected provider user.
 */
export default function ReviewsPanel({ providerUserId }) {
  const headingId = useId()
  const [summary, setSummary] = useState(null)
  const [reviews, setReviews] = useState([])
  const [status, setStatus] = useState(providerUserId ? 'loading' : 'idle')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!providerUserId) {
      setSummary(null)
      setReviews([])
      setError('')
      setStatus('idle')
      return undefined
    }
    const controller = new AbortController()
    setStatus('loading')
    setError('')
    ;(async () => {
      try {
        const [summaryData, page] = await Promise.all([
          fetchRatingSummary(providerUserId, { signal: controller.signal }),
          fetchProviderReviews(providerUserId, { pageSize: 6, signal: controller.signal }),
        ])
        if (controller.signal.aborted) return
        setSummary(summaryData)
        setReviews(Array.isArray(page?.items) ? page.items : [])
        setStatus('ready')
      } catch (loadError) {
        if (controller.signal.aborted || loadError?.code === 'REQUEST_CANCELLED') return
        setError(loadError?.message || 'Could not load reviews right now.')
        setStatus('error')
      }
    })()
    return () => controller.abort()
  }, [providerUserId])

  if (!providerUserId) return null

  const totalReviews = summary?.totalReviews ?? 0
  const hasReviews = summary?.averageRating != null && totalReviews > 0

  return (
    <section className="sv-reviews" aria-labelledby={headingId}>
      <div className="sv-reviews__head">
        <div>
          <p className="ln-eyebrow">Verified feedback</p>
          <h2 id={headingId} className="sv-section-title">
            Provider reviews
          </h2>
        </div>
        {status === 'ready' && hasReviews && (
          <div className="sv-reviews__summary">
            <span className="sv-reviews__score">
              <Star size={16} fill="currentColor" aria-hidden="true" />
              {Number(summary.averageRating).toFixed(1)} average
            </span>
            <span className="sv-reviews__count">
              {totalReviews} review{totalReviews === 1 ? '' : 's'}
            </span>
          </div>
        )}
      </div>

      {status === 'loading' && (
        <div className="sv-reviews__loading" role="status">
          <span className="visually-hidden">Loading reviews...</span>
          <div className="sv-reviews__skel" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}

      {status === 'error' && (
        <p className="sv-reviews__alert" role="alert">
          {error}
        </p>
      )}

      {status === 'ready' && !hasReviews && (
        <p className="sv-reviews__empty">No reviews yet</p>
      )}

      {status === 'ready' && (
        reviews.length === 0 ? (
          <p className="sv-reviews__muted">No verified reviews yet.</p>
        ) : (
          <div className="sv-reviews__list">
            {reviews.map((review) => {
              const text = review.reviewText || review.comment || ''
              return (
                <article key={review.id} className="sv-review">
                  <header className="sv-review__head">
                    <div>
                      <p className="sv-review__author">{review.authorName}</p>
                      {review.locality && (
                        <p className="sv-review__meta">{review.locality}</p>
                      )}
                    </div>
                    <span
                      className="sv-review__rating"
                      role="img"
                      aria-label={`Rated ${review.rating} out of 5`}
                    >
                      <Star size={14} fill="currentColor" aria-hidden="true" />
                      <span aria-hidden="true">{Number(review.rating).toFixed(1)}</span>
                    </span>
                  </header>
                  {text && <p className="sv-review__text">{text}</p>}
                  {review.response?.responseText && (
                    <div className="sv-review__reply">
                      <span className="sv-review__reply-label">Provider response</span>
                      <p>{review.response.responseText}</p>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )
      )}
    </section>
  )
}
