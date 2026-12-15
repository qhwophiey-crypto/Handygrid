import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { bookingTypeLabels, formatPrice, pricingTypeLabels } from '../../../utils/format'
import { INITIAL_PROVIDER_SERVICES } from '../../../data/providerDashboardData'

const EMPTY_FORM = {
  title: '',
  category: 'Electrical & Solar',
  pricingType: 'FIXED',
  amount: '200',
  durationMins: '90',
  bookingType: 'REQUEST',
  description: '',
}

export default function ServicesPage() {
  usePageMeta({
    title: 'Provider Services — HANDY GRID',
    description: 'Manage your HandyGrid service catalog and pricing.',
  })

  const [services, setServices] = useState(INITIAL_PROVIDER_SERVICES)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)

  const toggleActive = (id) => {
    setServices((prev) =>
      prev.map((srv) => (srv.id === id ? { ...srv, active: !srv.active } : srv)),
    )
  }

  const handleDelete = (id) => {
    setServices((prev) => prev.filter((srv) => srv.id !== id))
  }

  const handleAddService = (event) => {
    event.preventDefault()
    if (!form.title.trim()) return

    const numericAmount = Number(form.amount) || 0
    const pricing =
      form.pricingType === 'QUOTE_REQUIRED'
        ? { type: 'QUOTE_REQUIRED' }
        : form.pricingType === 'HOURLY'
          ? { type: 'HOURLY', amount: numericAmount, unit: 'hour' }
          : { type: form.pricingType, amount: numericAmount }

    const newService = {
      id: `SRV-${Date.now().toString().slice(-4)}`,
      title: form.title.trim(),
      category: form.category,
      pricing,
      durationMins: Number(form.durationMins) || 60,
      bookingType: form.bookingType,
      active: true,
      description: form.description.trim() || 'Standard service package.',
    }

    setServices((prev) => [newService, ...prev])
    setForm(EMPTY_FORM)
    setShowForm(false)
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <p className="text-secondary mb-0">
          {services.filter((s) => s.active).length} active services visible to customers.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm d-inline-flex align-items-center gap-2"
          onClick={() => setShowForm((v) => !v)}
        >
          <Icon name={showForm ? 'x-lg' : 'plus-lg'} />
          <span>{showForm ? 'Cancel' : 'Add service'}</span>
        </button>
      </div>

      {showForm && (
        <section className="hg-provider-panel">
          <h2 className="h5 fw-bold mb-3">Create new service</h2>
          <form onSubmit={handleAddService} className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="srv-title">
                Service title
              </label>
              <input
                id="srv-title"
                type="text"
                className="form-control"
                required
                placeholder="e.g. Solar Battery Bank Maintenance"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>

            <div className="col-12 col-md-3">
              <label className="form-label" htmlFor="srv-pricing">
                Pricing model
              </label>
              <select
                id="srv-pricing"
                className="form-select"
                value={form.pricingType}
                onChange={(e) => setForm((f) => ({ ...f, pricingType: e.target.value }))}
              >
                {Object.entries(pricingTypeLabels)
                  .filter(([k]) => k !== 'PRICE_RANGE')
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            </div>

            <div className="col-12 col-md-3">
              <label className="form-label" htmlFor="srv-amount">
                Price (GH₵)
              </label>
              <input
                id="srv-amount"
                type="number"
                min="0"
                className="form-control"
                disabled={form.pricingType === 'QUOTE_REQUIRED'}
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </div>

            <div className="col-12 col-md-4">
              <label className="form-label" htmlFor="srv-booking-type">
                Booking mode
              </label>
              <select
                id="srv-booking-type"
                className="form-select"
                value={form.bookingType}
                onChange={(e) => setForm((f) => ({ ...f, bookingType: e.target.value }))}
              >
                {Object.entries(bookingTypeLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-12 col-md-8">
              <label className="form-label" htmlFor="srv-desc">
                Description
              </label>
              <input
                id="srv-desc"
                type="text"
                className="form-control"
                placeholder="What is included in this service?"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="col-12 d-flex justify-content-end">
              <button type="submit" className="btn btn-primary">
                Save service
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="row g-3">
        {services.map((srv) => (
          <div key={srv.id} className="col-12 col-md-6">
            <article className="hg-provider-panel h-100 d-flex flex-column justify-content-between gap-3">
              <div>
                <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <h2 className="h6 fw-bold mb-0">{srv.title}</h2>
                  <span
                    className={`hg-provider-pill ${
                      srv.active ? 'is-completed' : 'is-cancelled'
                    }`}
                  >
                    {srv.active ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="small text-secondary mb-2">{srv.description}</p>
                <div className="d-flex flex-wrap gap-3 small">
                  <span className="fw-semibold text-hg-blue tabular-nums">
                    {formatPrice(srv.pricing)}
                  </span>
                  <span className="text-secondary">
                    <Icon name="clock" className="me-1" />
                    {srv.durationMins} mins
                  </span>
                  <span className="text-secondary">
                    {bookingTypeLabels[srv.bookingType]}
                  </span>
                </div>
              </div>

              <div className="d-flex align-items-center justify-content-between pt-2 border-top">
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`toggle-${srv.id}`}
                    checked={srv.active}
                    onChange={() => toggleActive(srv.id)}
                  />
                  <label className="form-check-label small" htmlFor={`toggle-${srv.id}`}>
                    {srv.active ? 'Visible to customers' : 'Hidden'}
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => handleDelete(srv.id)}
                >
                  Remove
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  )
}
