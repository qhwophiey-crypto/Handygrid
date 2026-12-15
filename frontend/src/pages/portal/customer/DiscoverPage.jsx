import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../../context/AuthContext'
import { fetchAddresses } from '../../../services/accountService'
import { fetchCategories, searchServices } from '../../../services/catalogService'
import ProfileCompleteness from '../../../components/account/ProfileCompleteness'
import Icon from '../../../components/common/Icon'
import StatusBadge from '../../../components/common/StatusBadge'
import PortalPage from '../PortalPage'
import {
  bookingTypeOptions,
  pricingTypeOptions,
  providerTypeOptions,
  sortOptions,
} from '../../../utils/listingQuery'
import { formatPrice } from '../../../utils/format'
import useCountUp from '../../../hooks/useCountUp'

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

const PAGE_SIZE = 6
const EMPTY_FILTERS = {
  q: '',
  location: '',
  category: '',
  type: '',
  pricing: '',
  booking: '',
  sort: 'recommended',
}

function CatalogListingCard({ listing, categories }) {
  const category = categories.find((item) => item.slug === listing.categorySlug)

  return (
    <article
      className="hg-card hg-spot h-100 overflow-hidden d-flex flex-column"
      onMouseMove={handleSpotMove}
    >
      <div className="ratio ratio-16x9 overflow-hidden">
        {category?.image ? (
          <img
            src={category.image}
            alt={category.imageAlt || `${listing.title} illustrative visual`}
            className="w-100 h-100 object-fit-cover"
          />
        ) : (
          <div className="d-flex align-items-center justify-content-center bg-light" aria-hidden="true">
            <Icon name={category?.icon || 'briefcase'} />
          </div>
        )}
      </div>
      <div className="p-3 d-flex flex-column flex-grow-1">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <span className="small text-muted">{category?.name || 'Service'}</span>
          <StatusBadge variant="sample">Sample listing</StatusBadge>
        </div>
        <h3 className="h5 mb-2">{listing.title}</h3>
        <p className="mb-2">{listing.summary}</p>
        <p className="small text-muted mb-2">
          <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} />{' '}
          {listing.providerName}
          <span className="mx-2" aria-hidden="true">·</span>
          <Icon name="geo-alt" /> {listing.area}, {listing.location}
        </p>
        <div className="d-flex align-items-center justify-content-between gap-2 mt-auto pt-2 border-top">
          <span className="small">
            <Icon name="star-fill" /> {Number(listing.rating).toFixed(1)}
            <span className="text-muted"> ({listing.reviewCount} sample reviews)</span>
          </span>
          <strong className="text-end">{formatPrice(listing.pricing)}</strong>
        </div>
      </div>
    </article>
  )
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="form-label">
      <span className="small fw-semibold">{label}</span>
      <select className="form-select mt-1" value={value} onChange={onChange}>
        {options.map((option) => (
          <option key={option.value || 'any'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function DiscoverPage() {
  const { user } = useAuth()
  const [addresses, setAddresses] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [categoryError, setCategoryError] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [results, setResults] = useState({ items: [], total: 0 })
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const [categoryRetryCount, setCategoryRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    fetchAddresses()
      .then((list) => active && setAddresses(list))
      .catch(() => active && setAddresses([]))

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setCategoryStatus('loading')
    setCategoryError(null)

    fetchCategories({ signal: controller.signal })
      .then((list) => {
        if (active) {
          setCategories(list)
          setCategoryStatus('ready')
          setCategoryError(null)
        }
      })
      .catch((requestError) => {
        if (active) {
          setCategoryError(requestError)
          setCategoryStatus('error')
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [categoryRetryCount])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setStatus('loading')

    searchServices(filters, { page, pageSize: PAGE_SIZE, signal: controller.signal })
      .then((result) => {
        if (active) {
          setResults(result)
          setStatus('ready')
          setError(null)
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError)
          setStatus('error')
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [filters, page, retryCount])

  // Count-up on the results total (reduced motion: final value at once).
  const displayedTotal = useCountUp(status === 'ready' ? results.total : 0)

  if (!user) return null

  const totalPages = Math.max(1, Math.ceil(results.total / PAGE_SIZE))
  const hasActiveFilters = Object.entries(filters).some(
    ([key, value]) => value !== EMPTY_FILTERS[key],
  )

  function updateDraft(key, value) {
    setDraftFilters((current) => ({ ...current, [key]: value }))
  }

  function submitFilters(event) {
    event.preventDefault()
    setFilters({ ...draftFilters })
    setPage(1)
  }

  function selectCategory(category) {
    const next = { ...filters, category }
    setFilters(next)
    setDraftFilters(next)
    setPage(1)
  }

  function clearFilters() {
    setFilters({ ...EMPTY_FILTERS })
    setDraftFilters({ ...EMPTY_FILTERS })
    setPage(1)
  }

  return (
    <div className="d-grid gap-4">
      <PortalPage kicker="Customer dashboard" title="Discover">
        Explore services, compare sample listings, and narrow results by
        category, location, and booking preferences.
      </PortalPage>

      <section className="hg-card p-3 p-lg-4" aria-labelledby="discovery-search-heading">
        <h2 id="discovery-search-heading" className="h4 mb-3">Find a service</h2>
        <form onSubmit={submitFilters}>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label w-100">
                <span className="small fw-semibold">Service or provider</span>
                <input
                  className="form-control mt-1"
                  type="search"
                  value={draftFilters.q}
                  onChange={(event) => updateDraft('q', event.target.value)}
                  placeholder="Try plumbing, cleaning, or photography"
                />
              </label>
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label w-100">
                <span className="small fw-semibold">Location</span>
                <input
                  className="form-control mt-1"
                  type="search"
                  value={draftFilters.location}
                  onChange={(event) => updateDraft('location', event.target.value)}
                  placeholder="City, town, or neighbourhood"
                />
              </label>
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <FilterSelect
                label="Provider"
                value={draftFilters.type}
                options={providerTypeOptions}
                onChange={(event) => updateDraft('type', event.target.value)}
              />
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <FilterSelect
                label="Pricing"
                value={draftFilters.pricing}
                options={pricingTypeOptions}
                onChange={(event) => updateDraft('pricing', event.target.value)}
              />
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <FilterSelect
                label="Booking"
                value={draftFilters.booking}
                options={bookingTypeOptions}
                onChange={(event) => updateDraft('booking', event.target.value)}
              />
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <FilterSelect
                label="Sort by"
                value={draftFilters.sort}
                options={sortOptions}
                onChange={(event) => updateDraft('sort', event.target.value)}
              />
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-3">
            <button type="submit" className="btn btn-primary">
              <Icon name="search" /> Search services
            </button>
            {hasActiveFilters && (
              <button type="button" className="btn btn-outline-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="discovery-categories-heading">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h2 id="discovery-categories-heading" className="h4 mb-1">Browse categories</h2>
            <p className="small text-muted mb-0">Choose a category to filter available sample services.</p>
          </div>
          {categoryStatus === 'error' && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setCategoryRetryCount((count) => count + 1)}
            >
              Retry categories
            </button>
          )}
        </div>
        {categoryStatus === 'loading' && <p role="status">Loading categories…</p>}
        {categoryStatus === 'error' && (
          <p role="alert">
            {categoryError?.message || 'Categories could not be loaded.'}
          </p>
        )}
        {categoryStatus === 'ready' && (
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className={`btn ${filters.category ? 'btn-outline-primary' : 'btn-primary'}`}
              aria-pressed={!filters.category}
              onClick={() => selectCategory('')}
            >
              All services
            </button>
            {categories.map((category) => (
              <button
                type="button"
                key={category.slug}
                className={`btn ${
                  filters.category === category.slug ? 'btn-primary' : 'btn-outline-primary'
                }`}
                aria-pressed={filters.category === category.slug}
                onClick={() => selectCategory(category.slug)}
              >
                {category.name}
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="discovery-results-heading">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h2 id="discovery-results-heading" className="h4 mb-1">Explore services</h2>
            {status === 'ready' && (
              <p className="small text-muted mb-0" role="status">
                <span aria-hidden="true">{displayedTotal} </span>
                <span className="visually-hidden">{results.total} </span>
                sample {results.total === 1 ? 'service' : 'services'} found
              </p>
            )}
          </div>
          {status === 'ready' && results.total > 0 && (
            <span className="small text-muted">Page {page} of {totalPages}</span>
          )}
        </div>

        {status === 'loading' && (
          <>
            <p role="status" aria-busy="true">Loading services…</p>
            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <div className="col" key={index}>
                  <div className="hg-card hg-skeleton-shimmer" style={{ minHeight: '12rem' }} />
                </div>
              ))}
            </div>
          </>
        )}
        {status === 'error' && (
          <div className="state-panel" role="alert">
            <h3 className="h5">We couldn’t load services</h3>
            <p className="text-muted">
              {error?.message || 'Something went wrong while loading services.'}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {status === 'ready' && results.total === 0 && (
          <div className="state-panel">
            <h3 className="h5">No services match these filters</h3>
            <p className="text-muted">Try another search or clear your filters.</p>
            {hasActiveFilters && (
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {status === 'ready' && results.items.length > 0 && (
          <>
            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
              {results.items.map((listing) => (
                <div className="col" key={listing.id}>
                  <CatalogListingCard listing={listing} categories={categories} />
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="d-flex justify-content-center align-items-center gap-3 mt-4" aria-label="Service results pages">
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  disabled={page === 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <span aria-live="polite">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  disabled={page === totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      <ProfileCompleteness user={user} addresses={addresses} nudgeTo="/app/profile-setup" />
      <p className="mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
        Or jump straight to <Link to="/app/bookings">your bookings</Link>.
      </p>
    </div>
  )
}
