import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import Icon from '../../components/common/Icon'
import usePageMeta from '../../hooks/usePageMeta'
import { fetchCategories, searchServices } from '../../services/catalogService'
import { formatPrice } from '../../utils/format'
import useCountUp from '../../hooks/useCountUp'
import Reveal from '../../components/Reveal.jsx'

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

const PAGE_SIZE = 12

function ListingCard({ listing, categories }) {
  const category = categories.find((item) => item.slug === listing.categorySlug)
  const areaAndLocation = [listing.area, listing.location].filter(Boolean).join(', ')

  return (
    <article
      className="hg-card hg-spot h-100 overflow-hidden d-flex flex-column"
      onMouseMove={handleSpotMove}
    >
      <div className="p-3 d-flex flex-column flex-grow-1">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <span className="small text-muted">{category?.name || 'Service'}</span>
        </div>
        <h3 className="h5 mb-2">
          <Link to={`/services/${listing.slug}`} className="text-reset text-decoration-none">
            {listing.title}
          </Link>
        </h3>
        {listing.summary && <p className="mb-2">{listing.summary}</p>}
        <p className="small text-muted mb-2">
          <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} />{' '}
          {listing.providerName}
          {areaAndLocation && (
            <>
              <span className="mx-2" aria-hidden="true">·</span>
              <Icon name="geo-alt" /> {areaAndLocation}
            </>
          )}
        </p>
        <div className="d-flex align-items-center justify-content-between gap-2 mt-auto pt-2 border-top">
          <span className="small text-muted">{category?.name || ''}</span>
          <strong className="text-end">{formatPrice(listing.pricing)}</strong>
        </div>
        <Link to={`/services/${listing.slug}`} className="btn btn-outline-primary btn-sm mt-3">
          View service
        </Link>
      </div>
    </article>
  )
}

export default function PublicBrowsePage() {
  usePageMeta({
    title: 'Browse Services',
    description:
      'Search local services and verified professionals across Takoradi, Sekondi, and surrounding environs.',
  })

  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const q = searchParams.get('q') || ''
  const location = searchParams.get('location') || ''
  const category = searchParams.get('category') || ''

  const [draftQ, setDraftQ] = useState(q)
  const [draftLocation, setDraftLocation] = useState(location)
  const [page, setPage] = useState(1)
  const [categories, setCategories] = useState([])
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [results, setResults] = useState({ items: [], total: 0 })
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  // Keep the form in step with the URL (hero search lands here with ?q=).
  useEffect(() => {
    setDraftQ(q)
    setDraftLocation(location)
    setPage(1)
  }, [q, location, category])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setCategoryStatus('loading')

    fetchCategories({ signal: controller.signal })
      .then((list) => {
        if (active) {
          setCategories(Array.isArray(list) ? list : [])
          setCategoryStatus('ready')
        }
      })
      .catch(() => {
        if (active) setCategoryStatus('error')
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setStatus('loading')

    const filters = {
      q,
      location,
      category,
      type: '',
      pricing: '',
      booking: '',
      sort: 'recommended',
    }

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
  }, [q, location, category, page, retryCount])

  function submitSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (draftQ.trim()) params.set('q', draftQ.trim())
    if (draftLocation.trim()) params.set('location', draftLocation.trim())
    if (category) params.set('category', category)
    const query = params.toString()
    navigate(query ? `/services?${query}` : '/services')
  }

  const totalPages = Math.max(1, Math.ceil((results.total || 0) / PAGE_SIZE))
  const hasActiveParams = Boolean(q || location || category)
  // Count-up on the results total (reduced motion: final value at once).
  const displayedTotal = useCountUp(status === 'ready' ? results.total || 0 : 0)

  return (
    <div className="d-grid gap-4">
      <header>
        <p className="small fw-semibold text-hg-blue mb-2">Browse Services</p>
        <h1 className="font-display h1 fw-bold mb-2">Find a service</h1>
        <p className="text-muted mb-0">
          Search local services by keyword, location, or category.
        </p>
      </header>

      <section className="hg-card p-3 p-lg-4" aria-labelledby="public-search-heading">
        <h2 id="public-search-heading" className="h4 mb-3">Search services</h2>
        <form onSubmit={submitSearch}>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label w-100">
                <span className="small fw-semibold">Service or provider</span>
                <input
                  className="form-control mt-1"
                  type="search"
                  value={draftQ}
                  onChange={(event) => setDraftQ(event.target.value)}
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
                  value={draftLocation}
                  onChange={(event) => setDraftLocation(event.target.value)}
                  placeholder="City, town, or neighbourhood"
                />
              </label>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-3">
            <button type="submit" className="btn btn-primary">
              <Icon name="search" /> Search services
            </button>
            {hasActiveParams && (
              <Link to="/services" className="btn btn-outline-secondary">
                Clear filters
              </Link>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="public-categories-heading">
        <h2 id="public-categories-heading" className="h4 mb-3">Browse categories</h2>
        {categoryStatus === 'loading' && <p role="status">Loading categories…</p>}
        {categoryStatus === 'error' && (
          <p role="alert" className="text-muted">Categories could not be loaded.</p>
        )}
        {categoryStatus === 'ready' && (
          <div className="d-flex flex-wrap gap-2">
            <Link
              to="/services"
              className={`btn ${category ? 'btn-outline-primary' : 'btn-primary'}`}
              aria-current={category ? undefined : 'true'}
            >
              All services
            </Link>
            {categories.map((item) => (
              <Link
                key={item.slug || item.id}
                to={`/services?category=${encodeURIComponent(item.slug)}`}
                className={`btn ${
                  category === item.slug ? 'btn-primary' : 'btn-outline-primary'
                }`}
                aria-current={category === item.slug ? 'true' : undefined}
              >
                {item.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      <Reveal>
      <section aria-labelledby="public-results-heading">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h2 id="public-results-heading" className="h4 mb-1">Explore services</h2>
            {status === 'ready' && (
              <p className="small text-muted mb-0" role="status">
                <span aria-hidden="true">{displayedTotal} </span>
                <span className="visually-hidden">{results.total} </span>
                {results.total === 1 ? 'service' : 'services'} found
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
              {Array.from({ length: 6 }).map((_, index) => (
                <div className="col" key={index}>
                  <div className="hg-card overflow-hidden">
                    <div className="hg-skeleton-shimmer" style={{ height: '7.5rem' }} />
                    <div className="p-3">
                      <div className="hg-skeleton-shimmer rounded mb-2" style={{ height: '1rem', width: '60%' }} />
                      <div className="hg-skeleton-shimmer rounded mb-2" style={{ height: '1rem', width: '85%' }} />
                      <div className="hg-skeleton-shimmer rounded" style={{ height: '1rem', width: '40%' }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {status === 'error' && (
          <div className="state-panel" role="alert">
            <h3 className="h5">We could not load services</h3>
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
            {hasActiveParams && (
              <Link to="/services" className="btn btn-primary">
                Clear filters
              </Link>
            )}
          </div>
        )}
        {status === 'ready' && results.items.length > 0 && (
          <>
            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
              {results.items.map((listing) => (
                <div className="col" key={listing.id || listing.slug}>
                  <ListingCard listing={listing} categories={categories} />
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
      </Reveal>
    </div>
  )
}
