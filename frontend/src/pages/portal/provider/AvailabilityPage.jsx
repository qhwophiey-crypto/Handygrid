import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { INITIAL_WEEKLY_HOURS } from '../../../data/providerDashboardData'

export default function AvailabilityPage() {
  usePageMeta({
    title: 'Provider Availability — HANDY GRID',
    description: 'Configure your weekly schedule, instant booking, and blocked dates.',
  })

  const [hours, setHours] = useState(INITIAL_WEEKLY_HOURS)
  const [instantBooking, setInstantBooking] = useState(true)
  const [blockedDates, setBlockedDates] = useState(['2026-12-25', '2026-12-26'])
  const [newDate, setNewDate] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)

  const toggleDay = (day) => {
    setHours((prev) =>
      prev.map((item) => (item.day === day ? { ...item, enabled: !item.enabled } : item)),
    )
    setSavedNotice(false)
  }

  const updateTime = (day, field, value) => {
    setHours((prev) =>
      prev.map((item) => (item.day === day ? { ...item, [field]: value } : item)),
    )
    setSavedNotice(false)
  }

  const addBlockedDate = (e) => {
    e.preventDefault()
    if (!newDate || blockedDates.includes(newDate)) return
    setBlockedDates((prev) => [...prev, newDate].sort())
    setNewDate('')
  }

  return (
    <div className="row g-4">
      <div className="col-12 col-lg-8">
        <section className="hg-provider-panel">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <div>
              <h2 className="h5 fw-bold mb-1">Weekly working hours</h2>
              <p className="text-secondary small mb-0">
                Customers can only book slots within your active hours.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setSavedNotice(true)}
            >
              Save schedule
            </button>
          </div>

          {savedNotice && (
            <div className="alert alert-success py-2 small" role="status">
              <Icon name="check-circle" className="me-2" />
              Availability schedule updated.
            </div>
          )}

          <div className="d-flex flex-column gap-2">
            {hours.map((slot) => (
              <div
                key={slot.day}
                className="p-3 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3"
              >
                <div className="form-check form-switch mb-0" style={{ minWidth: 140 }}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`day-${slot.day}`}
                    checked={slot.enabled}
                    onChange={() => toggleDay(slot.day)}
                  />
                  <label className="form-check-label fw-semibold" htmlFor={`day-${slot.day}`}>
                    {slot.day}
                  </label>
                </div>

                {slot.enabled ? (
                  <div className="d-flex align-items-center gap-2">
                    <input
                      type="time"
                      className="form-control form-control-sm"
                      value={slot.start}
                      onChange={(e) => updateTime(slot.day, 'start', e.target.value)}
                      aria-label={`${slot.day} start time`}
                    />
                    <span className="text-secondary small">to</span>
                    <input
                      type="time"
                      className="form-control form-control-sm"
                      value={slot.end}
                      onChange={(e) => updateTime(slot.day, 'end', e.target.value)}
                      aria-label={`${slot.day} end time`}
                    />
                  </div>
                ) : (
                  <span className="small text-secondary">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="col-12 col-lg-4 d-flex flex-column gap-4">
        <section className="hg-provider-panel">
          <h2 className="h6 fw-bold mb-2">Booking preferences</h2>
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id="instant-booking-toggle"
              checked={instantBooking}
              onChange={(e) => setInstantBooking(e.target.checked)}
            />
            <label className="form-check-label fw-semibold" htmlFor="instant-booking-toggle">
              Allow Instant Booking
            </label>
          </div>
          <p className="small text-secondary mt-2 mb-0">
            When enabled, eligible customers can confirm open slots immediately without waiting
            for manual approval.
          </p>
        </section>

        <section className="hg-provider-panel">
          <h2 className="h6 fw-bold mb-2">Blocked dates / time off</h2>
          <form onSubmit={addBlockedDate} className="d-flex gap-2 mb-3">
            <input
              type="date"
              className="form-control form-control-sm"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              aria-label="Block date"
            />
            <button type="submit" className="btn btn-outline-primary btn-sm">
              Block
            </button>
          </form>

          <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
            {blockedDates.map((d) => (
              <li
                key={d}
                className="d-flex align-items-center justify-content-between px-3 py-2 rounded-3 border small"
              >
                <span>
                  <Icon name="calendar-x" className="me-2 text-danger" />
                  {d}
                </span>
                <button
                  type="button"
                  className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                  onClick={() => setBlockedDates((prev) => prev.filter((x) => x !== d))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
