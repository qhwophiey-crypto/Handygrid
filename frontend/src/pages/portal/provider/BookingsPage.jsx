import { useEffect, useMemo, useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { formatCedis } from '../../../utils/format'
import {
  acceptBooking,
  completeBooking,
  fetchMyBookings,
  rejectBooking,
  startBooking,
} from '../../../services/bookingService'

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

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function formatTimeRange(booking) {
  if (!booking.scheduledStart) return '—'
  const start = new Date(booking.scheduledStart)
  if (Number.isNaN(start.getTime())) return booking.scheduledStart

  const time = start.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })

  if (!booking.scheduledEnd) return time

  const end = new Date(booking.scheduledEnd)
  if (Number.isNaN(end.getTime())) return time

  return `${time} – ${end.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })}`
}

function bookingLocation(booking) {
  return (
    [booking.serviceArea, booking.serviceCity].filter(Boolean).join(', ') ||
    booking.serviceAddressSnapshot ||
    '—'
  )
}

export default function BookingsPage() {
  usePageMeta({
    title: 'Provider Bookings — HANDY GRID',
    description: 'Accept, start, and complete customer service bookings.',
  })

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    ;(async () => {
      try {
        const data = await fetchMyBookings({ signal: controller.signal })
        setBookings(Array.isArray(data) ? data : [])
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
        item.customerName?.toLowerCase().includes(q) ||
        item.serviceTitle?.toLowerCase().includes(q) ||
        String(item.id).includes(q) ||
        item.bookingReference?.toLowerCase().includes(q) ||
        bookingLocation(item).toLowerCase().includes(q)

      return matchesStatus && matchesQuery
    })
  }, [bookings, filter, search])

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

  function handleAccept(booking) {
    runAction(booking.id, () => acceptBooking(booking.id)).catch(() => {})
  }

  function handleStart(booking) {
    runAction(booking.id, () => startBooking(booking.id)).catch(() => {})
  }

  function handleComplete(booking) {
    runAction(booking.id, () => completeBooking(booking.id)).catch(() => {})
  }

  function handleDecline(booking) {
    const reason = window.prompt('Reason for declining this booking:')
    if (!reason?.trim()) return
    runAction(booking.id, () => rejectBooking(booking.id, reason)).catch(() => {})
  }

  return (
    <div className="d-flex flex-column gap-4">
      <section className="hg-provider-panel">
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
              placeholder="Search customer, job, area…"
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
                <th>Customer</th>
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
                    Loading bookings…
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
                  {filtered.map((job) => {
                    const badge = STATUS_BADGES[job.status] || STATUS_BADGES.PENDING
                    const isBusy = busyId === job.id

                    return (
                      <tr key={job.id}>
                        <td>
                          <div className="fw-semibold">{job.serviceTitle || 'Booking'}</div>
                          <div className="small text-secondary">
                            {job.bookingReference || job.publicId || `#${job.id}`} ·{' '}
                            {bookingLocation(job)}
                          </div>
                        </td>
                        <td>
                          <div>{job.customerName || 'Customer'}</div>
                          <div className="small text-secondary">{job.bookingType}</div>
                        </td>
                        <td>
                          <div>{formatDateTime(job.scheduledStart)}</div>
                          <div className="small text-secondary">{formatTimeRange(job)}</div>
                        </td>
                        <td className="fw-semibold tabular-nums">
                          {formatCedis(job.finalAmount ?? job.quotedAmount ?? 0)}
                        </td>
                        <td>
                          <span className={`hg-provider-pill ${badge.pill}`}>{badge.label}</span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                            {job.status === 'PENDING' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={isBusy}
                                  onClick={() => handleAccept(job)}
                                >
                                  {isBusy ? 'Working…' : 'Accept'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  disabled={isBusy}
                                  onClick={() => handleDecline(job)}
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {job.status === 'CONFIRMED' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleStart(job)}
                              >
                                {isBusy ? 'Working…' : 'Start job'}
                              </button>
                            )}
                            {job.status === 'IN_PROGRESS' && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={isBusy}
                                onClick={() => handleComplete(job)}
                              >
                                {isBusy ? 'Working…' : 'Mark completed'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              onClick={() =>
                                setSelectedId((prev) => (prev === job.id ? null : job.id))
                              }
                            >
                              {selectedId === job.id ? 'Hide' : 'Details'}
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
        <section className="hg-provider-panel" aria-live="polite">
          <div className="d-flex align-items-start justify-content-between gap-3">
            <div>
              <h2 className="h5 fw-bold mb-1">
                {selectedBooking.serviceTitle} (
                {selectedBooking.bookingReference ||
                  selectedBooking.publicId ||
                  `#${selectedBooking.id}`}
                )
              </h2>
              <p className="text-secondary small mb-2">
                Customer: <strong>{selectedBooking.customerName}</strong> ·{' '}
                {bookingLocation(selectedBooking)}
              </p>
              <p className="mb-1">
                <strong>Schedule:</strong> {formatDateTime(selectedBooking.scheduledStart)}
                {selectedBooking.scheduledEnd
                  ? ` – ${formatDateTime(selectedBooking.scheduledEnd)}`
                  : ''}
              </p>
              <p className="mb-1">
                <strong>Amount:</strong>{' '}
                {formatCedis(selectedBooking.finalAmount ?? selectedBooking.quotedAmount ?? 0)}
              </p>
              {selectedBooking.customerNotes ? (
                <p className="mb-1">
                  <strong>Customer notes:</strong> {selectedBooking.customerNotes}
                </p>
              ) : null}
              {selectedBooking.request?.customerMessage ? (
                <p className="mb-0">
                  <strong>Booking message:</strong> {selectedBooking.request.customerMessage}
                </p>
              ) : null}
              {selectedBooking.request?.providerResponse ? (
                <p className="mt-1 mb-0">
                  <strong>Provider response:</strong>{' '}
                  {selectedBooking.request.providerResponse}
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
    </div>
  )
}
