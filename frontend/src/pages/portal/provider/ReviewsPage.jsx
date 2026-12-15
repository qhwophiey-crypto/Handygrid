import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { INITIAL_REVIEWS } from '../../../data/providerDashboardData'
import useCountUp from '../../../hooks/useCountUp'

export default function ReviewsPage() {
  usePageMeta({
    title: 'Provider Reviews — HANDY GRID',
    description: 'Read verified customer ratings and publish replies.',
  })

  const [reviews, setReviews] = useState(INITIAL_REVIEWS)
  const [replyingId, setReplyingId] = useState(null)
  const [replyText, setReplyText] = useState('')

  const avg = (
    reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
  ).toFixed(1)

  // Count-up in tenths so the one-decimal display is preserved.
  const displayedAvgTenths = useCountUp(Math.round(Number(avg) * 10))

  const handleSaveReply = (id) => {
    const clean = replyText.trim()
    if (!clean) return
    setReviews((prev) =>
      prev.map((rev) => (rev.id === id ? { ...rev, reply: clean } : rev)),
    )
    setReplyingId(null)
    setReplyText('')
  }

  return (
    <div className="row g-4">
      <div className="col-12 col-lg-4">
        <section className="hg-provider-panel">
          <p className="text-secondary small mb-1">Overall rating</p>
          <div className="d-flex align-items-baseline gap-2 mb-3">
            <span className="display-5 fw-bold tabular-nums">
              <span aria-hidden="true">{(displayedAvgTenths / 10).toFixed(1)}</span>
              <span className="visually-hidden">{avg}</span>
            </span>
            <span className="text-secondary">/ 5.0 ({reviews.length} reviews)</span>
          </div>

          {[5, 4, 3, 2, 1].map((stars) => {
            const count = reviews.filter((r) => r.rating === stars).length
            const pct = Math.round((count / reviews.length) * 100)
            return (
              <div key={stars} className="d-flex align-items-center gap-2 mb-2 small">
                <span style={{ width: 42 }}>{stars} ★</span>
                <div className="progress flex-grow-1" style={{ height: 8 }}>
                  <div
                    className="progress-bar"
                    style={{ width: `${pct}%` }}
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
                <span className="text-secondary tabular-nums" style={{ width: 24 }}>
                  {count}
                </span>
              </div>
            )
          })}
        </section>
      </div>

      <div className="col-12 col-lg-8 d-flex flex-column gap-3">
        {reviews.map((rev) => (
          <article key={rev.id} className="hg-provider-panel">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <div>
                <strong>{rev.customerName}</strong>
                <div className="small text-secondary">
                  {rev.serviceName} · {rev.date}
                </div>
              </div>
              <span className="hg-provider-pill is-confirmed">
                <Icon name="star-fill" />
                {rev.rating}.0
              </span>
            </div>

            <p className="mb-2">{rev.comment}</p>

            {rev.reply ? (
              <div className="p-3 rounded-3 bg-hg-soft small">
                <strong>Your reply:</strong> {rev.reply}
              </div>
            ) : replyingId === rev.id ? (
              <div className="d-flex gap-2 mt-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Write a thank-you or clarification…"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  aria-label="Reply to review"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSaveReply(rev.id)}
                >
                  Post
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => {
                    setReplyingId(null)
                    setReplyText('')
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => setReplyingId(rev.id)}
              >
                Reply to review
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
