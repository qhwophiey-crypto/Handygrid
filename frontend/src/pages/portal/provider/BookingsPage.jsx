import { useMemo, useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { formatCedis } from '../../../utils/format'
import { INITIAL_PROVIDER_BOOKINGS } from '../../../data/providerDashboardData'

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
}

export default function BookingsPage() {
  usePageMeta({
    title: 'Provider Bookings — HANDY GRID',
    description: 'Accept, start, and complete customer service bookings.',
  })

  const [bookings, setBookings] = useState(INITIAL_PROVIDER_BOOKINGS)
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bookings.filter((item) => {
      const matchesStatus = filter === 'ALL' || item.status === filter
      const matchesQuery =
        !q ||
        item.customerName.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [bookings, filter, search])

  const selectedBooking = bookings.find((b) => b.id === selectedId) || null

  const updateStatus = (id, nextStatus) => {
    setBookings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
    )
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
              {filtered.map((job) => {
                const badge = STATUS_BADGES[job.status] || STATUS_BADGES.PENDING
                return (
                  <tr key={job.id}>
                    <td>
                      <div className="fw-semibold">{job.serviceName}</div>
                      <div className="small text-secondary">
                        {job.id} · {job.location}
                      </div>
                    </td>
                    <td>
                      <div>{job.customerName}</div>
                      <div className="small text-secondary">{job.customerPhone}</div>
                    </td>
                    <td>
                      <div>{job.scheduledDate}</div>
                      <div className="small text-secondary">{job.timeWindow}</div>
                    </td>
                    <td className="fw-semibold tabular-nums">{formatCedis(job.amount)}</td>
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
                              onClick={() => updateStatus(job.id, 'CONFIRMED')}
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => updateStatus(job.id, 'CANCELLED')}
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {job.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => updateStatus(job.id, 'IN_PROGRESS')}
                          >
                            Start job
                          </button>
                        )}
                        {job.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => updateStatus(job.id, 'COMPLETED')}
                          >
                            Mark completed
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
            </tbody>
          </table>
        </div>
      </section>

      {selectedBooking && (
        <section className="hg-provider-panel" aria-live="polite">
          <div className="d-flex align-items-start justify-content-between gap-3">
            <div>
              <h2 className="h5 fw-bold mb-1">
                {selectedBooking.serviceName} ({selectedBooking.id})
              </h2>
              <p className="text-secondary small mb-2">
                Customer: <strong>{selectedBooking.customerName}</strong> ·{' '}
                {selectedBooking.customerPhone} · {selectedBooking.location}
              </p>
              <p className="mb-0">{selectedBooking.notes}</p>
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
