import { useEffect, useMemo, useState } from 'react'
import PortalPage from '../PortalPage'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import ReviewSection from '../../../components/reviews/ReviewSection'
import PayBookingButton from '../../../components/payments/PayBookingButton'
import { formatCedis } from '../../../utils/format'
import {
  cancelBooking,
  confirmBookingCompletion,
  fetchMyBookings,
} from '../../../services/bookingService'
import { fetchMyPayments } from '../../../services/paymentService'

/**
 * Customer bookings (registry entry: `bookings`) — real /api/v1 bookings
 * for the signed-in customer: list, details, cancel, confirm completion,
 * and review submission on completed bookings. No demo data.
 */

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
]

const STATUS_BADGES = {
  PENDING: { label: 'Pending', pill: 'is-pending' },
  CONFIRMED: { label: 'Confirmed', pill: 'is-confirmed' },
  IN_PROGRESS: { label: 'In progress', pill: 'is-info' },
  COMPLETED: { label: 'Completed', pill: 'is-completed' },
  CANCELLED: { label: 'Cancelled', pill: 'is-cancelled' },
  REJECTED: { label: 'Rejected', pill: 'is-cancelled' },
  DISPUTED: { label: 'Disputed', pill: 'is-pending' },
  EXPIRED: { label: 'Expired', pill: 'is-cancelled' },
}

const CANCELLABLE = new Set(['PENDING', 'CONFIRMED', 'IN_PROGRESS'])

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function bookingLabel(booking) {
  return booking.bookingReference || booking.publicId || `#${booking.id}`
}

export default function BookingsPage() {
  usePageMeta({
    title: 'My Bookings — HANDY GRID',
    description: 'Track, manage and review your HandyGrid bookings.',
  })

  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [reviewBookingId, setReviewBookingId] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    ;(async () => {
      try {
        const [data, paymentRows] = await Promise.all([
          fetchMyBookings({ signal: controller.signal }),
          fetchMyPayments({ signal: controller.signal }).catch(() => []),
        ])
        setBookings(Array.isArray(data) ? data : [])
        setPayments(Array.isArray(paymentRows) ? paymentRows : [])
      } catch (error) {
        if (error?.code !== 'REQUEST_CANCELLED') {
          setLoadError(error.message || 'Could not load your bookings right now.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()

    return () => controller.abort()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bookings.filter((item) => {
      const matchesStatus = filter === 'ALL' || item.status === filter
      const matchesQuery =
        !q ||
        item.serviceTitle?.toLowerCase().includes(q) ||
        item.providerDisplayName?.toLowerCase().includes(q) ||
        bookingLabel(item).toLowerCase().includes(q)

      return matchesStatus && matchesQuery
    })
  }, [bookings, filter, search])

  const paymentByBookingId = useMemo(() => {
    const map = new Map()
    for (const payment of payments) {
      if (payment?.bookingId != null && !map.has(payment.bookingId)) {
        map.set(payment.bookingId, payment)
      }
    }
    return map
  }, [payments])

  const selectedBooking = bookings.find((booking) => booking.id === selectedId) || null

  function replaceBooking(updated) {
    setBookings((current) =>
      current.map((booking) => (booking.id === updated.id ? updated : booking)),
    )
  }

  async function runAction(bookingId, action) {
    setBusyId(bookingId)
    setActionError('')
    try {
      const updated = await action()
      replaceBooking(updated)
      return updated
    } catch (error) {
      setActionError(error.message || 'Could not update that booking.')
      throw error
    } finally {
      setBusyId(null)
    }
  }

  function handleCancel(booking) {
    const reason = window.prompt('Reason for cancelling this booking:')
    if (!reason?.trim()) return
    runAction(booking.id, () => cancelBooking(booking.id, reason)).catch(() => {})
  }

  function handleConfirmCompletion(booking) {
    runAction(booking.id, () => confirmBookingCompletion(booking.id)).catch(() => {})
  }

  return (
    <PortalPage kicker="Customer dashboard" title="Bookings">
      <div className="d-flex flex-column gap-4">
        <section className="hg-panel">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <div className="d-flex flex-wrap gap-2" role="tablist" aria-label="Booking status filter">
              {FILTERS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.key}
                  className={`btn btn-sm ${
                    filter === tab.key ? 'btn-primary' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="input-group input-group-sm" style={{ maxWidth: 280 }}>
              <span className="input-group-text">
                <Icon name="search" />
              </span>
              <input
                type="search"
                className="form-control"
                placeholder="Search service, provider, reference…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search bookings"
              />
            </div>
          </div>

          {actionError ? (
            <div className="alert alert-danger mb-3" role="alert">
              {actionError}
            </div>
          ) : null}

          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Provider</th>
                  <th>Schedule</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-secondary py-4">
                      Loading your bookings…
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={6} className="text-danger py-4" role="alert">
                      {loadError}
                    </td>
                  </tr>
                ) : (
                  <>
                    {filtered.map((booking) => {
                      const badge = STATUS_BADGES[booking.status] || STATUS_BADGES.PENDING
                      const isBusy = busyId === booking.id
                      const amount = booking.finalAmount ?? booking.quotedAmount ?? 0

                      return (
                        <tr key={booking.id}>
                          <td>
                            <div className="fw-semibold">{booking.serviceTitle || 'Booking'}</div>
                            <div className="small text-secondary">{bookingLabel(booking)}</div>
                          </td>
                          <td>
                            <div>{booking.providerDisplayName || 'Provider'}</div>
                            <div className="small text-secondary">{booking.bookingType}</div>
                          </td>
                          <td>
                            <div>{formatDateTime(booking.scheduledStart)}</div>
                            {booking.scheduledEnd ? (
                              <div className="small text-secondary">
                                Ends {formatDateTime(booking.scheduledEnd)}
                              </div>
                            ) : null}
                          </td>
                          <td className="fw-semibold tabular-nums">{formatCedis(amount)}</td>
                          <td>
                            <span className={`hg-provider-pill ${badge.pill}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex flex-wrap justify-content-end align-items-center gap-1">
                              <PayBookingButton
                                booking={booking}
                                payment={paymentByBookingId.get(booking.id) || null}
                              />
                              {CANCELLABLE.has(booking.status) && (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  disabled={isBusy}
                                  onClick={() => handleCancel(booking)}
                                >
                                  {isBusy ? 'Working…' : 'Cancel'}
                                </button>
                              )}
                              {booking.status === 'COMPLETED' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    disabled={isBusy}
                                    onClick={() => handleConfirmCompletion(booking)}
                                  >
                                    {isBusy ? 'Working…' : 'Confirm completion'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm"
                                    onClick={() =>
                                      setReviewBookingId((prev) =>
                                        prev === booking.id ? null : booking.id,
                                      )
                                    }
                                  >
                                    {reviewBookingId === booking.id ? 'Hide review' : 'Review'}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() =>
                                  setSelectedId((prev) => (prev === booking.id ? null : booking.id))
                                }
                              >
                                {selectedId === booking.id ? 'Hide' : 'Details'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}

                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center text-secondary py-4">
                          No bookings match your current filter.
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {selectedBooking && (
          <section className="hg-panel" aria-live="polite">
            <div className="d-flex align-items-start justify-content-between gap-3">
              <div>
                <h2 className="h5 fw-bold mb-1">
                  {selectedBooking.serviceTitle} ({bookingLabel(selectedBooking)})
                </h2>
                <p className="text-secondary small mb-2">
                  Provider: <strong>{selectedBooking.providerDisplayName}</strong>
                </p>
                <p className="mb-1">
                  <strong>Schedule:</strong> {formatDateTime(selectedBooking.scheduledStart)}
                  {selectedBooking.scheduledEnd
                    ? ` – ${formatDateTime(selectedBooking.scheduledEnd)}`
                    : ''}
                </p>
                <p className="mb-1">
                  <strong>Address:</strong>{' '}
                  {selectedBooking.serviceAddressSnapshot ||
                    [selectedBooking.serviceArea, selectedBooking.serviceCity]
                      .filter(Boolean)
                      .join(', ') ||
                    '—'}
                </p>
                {selectedBooking.customerNotes ? (
                  <p className="mb-1">
                    <strong>Your notes:</strong> {selectedBooking.customerNotes}
                  </p>
                ) : null}
                {selectedBooking.request?.customerMessage ? (
                  <p className="mb-1">
                    <strong>Booking message:</strong>{' '}
                    {selectedBooking.request.customerMessage}
                  </p>
                ) : null}
                {selectedBooking.request?.providerResponse ? (
                  <p className="mt-1 mb-0">
                    <strong>Provider response:</strong>{' '}
                    {selectedBooking.request.providerResponse}
                  </p>
                ) : null}
                {selectedBooking.cancellationReason ? (
                  <p className="mt-1 mb-0 text-danger">
                    <strong>Cancellation reason:</strong>{' '}
                    {selectedBooking.cancellationReason}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </div>
          </section>
        )}

        {reviewBookingId && (
          <section className="hg-panel" aria-live="polite">
            <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
              <h2 className="h5 fw-bold mb-0">Your review</h2>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setReviewBookingId(null)}
              >
                Close
              </button>
            </div>
            <ReviewSection
              providerUserId={bookings.find((b) => b.id === reviewBookingId)?.providerUserId}
              bookingId={reviewBookingId}
            />
          </section>
        )}
      </div>
    </PortalPage>
  )
}
