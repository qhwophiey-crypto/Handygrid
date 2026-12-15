import { useState } from 'react'
import { Link } from 'react-router'
import usePageMeta from '../../../hooks/usePageMeta'
import useCountUp from '../../../hooks/useCountUp'
import Icon from '../../../components/common/Icon'
import { formatCedis } from '../../../utils/format'
import {
  INITIAL_PROVIDER_BOOKINGS,
  INITIAL_PROVIDER_SERVICES,
  INITIAL_REVIEWS,
  INITIAL_TRANSACTIONS,
} from '../../../data/providerDashboardData'

// Spotlight hover (app.scss .hg-spot): publish the pointer position on
// the card as --spot-x / --spot-y for the radial glow.
function handleSpotMove(event) {
  const card = event.currentTarget
  const bounds = card.getBoundingClientRect()
  card.style.setProperty(
    '--spot-x',
    `${(((event.clientX - bounds.left) / bounds.width) * 100).toFixed(1)}%`,
  )
  card.style.setProperty(
    '--spot-y',
    `${(((event.clientY - bounds.top) / bounds.height) * 100).toFixed(1)}%`,
  )
}

const STATUS_LABELS = {
  PENDING: { label: 'Pending', pill: 'is-pending' },
  CONFIRMED: { label: 'Confirmed', pill: 'is-confirmed' },
  IN_PROGRESS: { label: 'In progress', pill: 'is-info' },
  COMPLETED: { label: 'Completed', pill: 'is-completed' },
  CANCELLED: { label: 'Cancelled', pill: 'is-cancelled' },
}

export default function OverviewPage() {
  usePageMeta({
    title: 'Provider Overview — HANDY GRID',
    description: 'Manage your HandyGrid bookings, services, availability, and earnings.',
  })

  const [bookings, setBookings] = useState(INITIAL_PROVIDER_BOOKINGS)

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length
  const activeCount = bookings.filter(
    (b) => b.status === 'CONFIRMED' || b.status === 'IN_PROGRESS',
  ).length
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length

  const totalEarnings = INITIAL_TRANSACTIONS.reduce((sum, tx) => sum + tx.net, 0)
  const activeServices = INITIAL_PROVIDER_SERVICES.filter((s) => s.active).length
  const avgRating = (
    INITIAL_REVIEWS.reduce((sum, r) => sum + r.rating, 0) / INITIAL_REVIEWS.length
  ).toFixed(1)

  // Count-up on the headline metrics (reduced motion: final value at once).
  // The rating animates in tenths so the one-decimal display is preserved.
  const displayedPending = useCountUp(pendingCount)
  const displayedActive = useCountUp(activeCount)
  const displayedEarnings = useCountUp(totalEarnings)
  const displayedRatingTenths = useCountUp(Math.round(Number(avgRating) * 10))

  const segments = [
    { key: 'pending', label: 'Pending', value: pendingCount, color: 'var(--hg-warning-400)' },
    { key: 'active', label: 'Active', value: activeCount, color: 'var(--hg-primary)' },
    { key: 'completed', label: 'Completed', value: completedCount, color: 'var(--hg-success-600)' },
    { key: 'cancelled', label: 'Cancelled', value: cancelledCount, color: 'var(--hg-danger-600)' },
  ]
  const totalBookings = bookings.length
  const DONUT_C = 2 * Math.PI * 56
  let cursor = 0

  const handleQuickAccept = (id) => {
    setBookings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'CONFIRMED' } : item)),
    )
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="hg-provider-stat-grid">
        <Link to="/provider/bookings" className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-warning">
            <Icon name="clock-history" />
          </span>
          <div className="min-w-0">
            <p className="hg-provider-stat-label">Pending requests</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{displayedPending}</span>
              <span className="visually-hidden">{pendingCount}</span>
            </p>
            <p className="hg-provider-stat-hint">Awaiting your confirmation</p>
          </div>
        </Link>

        <Link to="/provider/bookings" className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-brand">
            <Icon name="calendar-check" />
          </span>
          <div className="min-w-0">
            <p className="hg-provider-stat-label">Active jobs</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{displayedActive}</span>
              <span className="visually-hidden">{activeCount}</span>
            </p>
            <p className="hg-provider-stat-hint">Confirmed or in progress</p>
          </div>
        </Link>

        <Link to="/provider/earnings" className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-success">
            <Icon name="wallet2" />
          </span>
          <div className="min-w-0">
            <p className="hg-provider-stat-label">Monthly net earnings</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{formatCedis(displayedEarnings)}</span>
              <span className="visually-hidden">{formatCedis(totalEarnings)}</span>
            </p>
            <p className="hg-provider-stat-hint">Paid + in escrow</p>
          </div>
        </Link>

        <Link to="/provider/reviews" className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-info">
            <Icon name="star-fill" />
          </span>
          <div className="min-w-0">
            <p className="hg-provider-stat-label">Customer rating</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{(displayedRatingTenths / 10).toFixed(1)} / 5.0</span>
              <span className="visually-hidden">{avgRating} / 5.0</span>
            </p>
            <p className="hg-provider-stat-hint">
              {INITIAL_REVIEWS.length} verified reviews · {activeServices} active services
            </p>
          </div>
        </Link>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-7">
          <section className="hg-provider-panel h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <h2 className="h5 fw-bold mb-1">Upcoming & pending jobs</h2>
                <p className="text-secondary small mb-0">
                  Accept new customer requests or open full booking details.
                </p>
              </div>
              <Link to="/provider/bookings" className="btn btn-outline-primary btn-sm">
                All bookings
              </Link>
            </div>

            <div className="d-flex flex-column gap-3">
              {bookings.slice(0, 3).map((job) => {
                const badge = STATUS_LABELS[job.status] || STATUS_LABELS.PENDING
                return (
                  <div
                    key={job.id}
                    className="p-3 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                        <span className="fw-semibold">{job.serviceName}</span>
                        <span className={`hg-provider-pill ${badge.pill}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="small text-secondary">
                        <Icon name="person" className="me-1" />
                        {job.customerName} · <Icon name="geo-alt" className="me-1" />
                        {job.location}
                      </div>
                      <div className="small text-secondary mt-1">
                        <Icon name="clock" className="me-1" />
                        {job.scheduledDate}, {job.timeWindow} ·{' '}
                        <strong className="text-body">{formatCedis(job.amount)}</strong>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      {job.status === 'PENDING' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleQuickAccept(job.id)}
                        >
                          Accept job
                        </button>
                      )}
                      <Link
                        to="/provider/bookings"
                        className="btn btn-outline-secondary btn-sm"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <div className="col-12 col-lg-5">
          <section className="hg-provider-panel h-100 d-flex flex-column justify-content-between">
            <div>
              <h2 className="h5 fw-bold mb-1">Job status breakdown</h2>
              <p className="text-secondary small mb-3">
                {totalBookings} total bookings tracked in your portal
              </p>

              <div className="d-flex align-items-center gap-4 flex-wrap">
                <svg
                  width="144"
                  height="144"
                  viewBox="0 0 144 144"
                  role="img"
                  aria-label="Provider booking status distribution"
                >
                  <circle
                    cx="72"
                    cy="72"
                    r="56"
                    fill="none"
                    stroke="var(--hg-bg-muted)"
                    strokeWidth="20"
                  />
                  {segments.map((seg) => {
                    const length = totalBookings ? (seg.value / totalBookings) * DONUT_C : 0
                    const offset = -cursor
                    cursor += length
                    return (
                      <circle
                        key={seg.key}
                        cx="72"
                        cy="72"
                        r="56"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="20"
                        strokeDasharray={`${length} ${DONUT_C - length}`}
                        strokeDashoffset={offset}
                        transform="rotate(-90 72 72)"
                      />
                    )
                  })}
                </svg>

                <ul className="list-unstyled mb-0 flex-grow-1 d-flex flex-column gap-2">
                  {segments.map((seg) => (
                    <li
                      key={seg.key}
                      className="d-flex align-items-center justify-content-between small"
                    >
                      <span className="d-flex align-items-center gap-2">
                        <span
                          className="rounded-circle d-inline-block"
                          style={{ width: 10, height: 10, backgroundColor: seg.color }}
                        />
                        <span>{seg.label}</span>
                      </span>
                      <strong className="tabular-nums">{seg.value}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-3 mt-3 border-top d-flex flex-wrap gap-2">
              <Link to="/provider/services" className="btn btn-outline-primary btn-sm">
                <Icon name="tools" className="me-1" />
                Manage services
              </Link>
              <Link to="/provider/availability" className="btn btn-outline-secondary btn-sm">
                <Icon name="calendar-week" className="me-1" />
                Set hours
              </Link>
              <Link to="/provider/inbox" className="btn btn-outline-secondary btn-sm">
                <Icon name="chat-dots" className="me-1" />
                Open inbox
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
