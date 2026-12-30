import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import Icon from '../../components/common/Icon'
import { ArrowRight, Search, MapPin, Star } from '../../components/common/LucideIcons.jsx'
import usePageMeta from '../../hooks/usePageMeta'
import { fetchCategories, searchServices } from '../../services/catalogService'
import {
  formatPrice,
  pricingTypeLabels,
  providerTypeLabels,
  bookingTypeLabels,
} from '../../utils/format'
import useCountUp from '../../hooks/useCountUp'
import useStickyShadow from '../../hooks/useStickyShadow'

const PAGE_SIZE = 12

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
]

function readFilters(searchParams) {
  return {
    q: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    category: searchParams.get('category') || '',
    type: searchParams.get('type') || '',
    pricing: searchParams.get('pricing') || '',
    booking: searchParams.get('booking') || '',
    sort: searchParams.get('sort') || 'recommended',
    page: Number(searchParams.get('page')) || 1,
  }
}

/** Every filter lives in the URL so results can be shared and revisited. */
function writeFilters(navigate, filters, patch) {
  const next = { ...filters, ...patch }
  if (next.page === 1) delete next.page
  const params = new URLSearchParams()
  Object.entries(next).forEach(([key, value]) => {
    if (!value) return
    if (key === 'sort' && value === 'recommended') return
    params.set(key, value)
  })
  const query = params.toString()
  navigate(query ? `/services?${query}` : '/services')
}

export default function PublicBrowsePage() {
  usePageMeta({
    title: 'Browse Services',
    description:
      'Search local services and verified professionals across Takoradi, Sekondi, and surrounding environs.',
  })

  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const filters = readFilters(searchParams)
  const { q, location, category, type, pricing, booking, sort, page } = filters

  const [draftQ, setDraftQ] = useState(q)
  const [draftLocation, setDraftLocation] = useState(location)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [categories, setCategories] = useState([])
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [results, setResults] = useState({ items: [], total: 0 })
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  // Keep the form in step with the URL (the hero search lands here with ?q=).
  useEffect(() => {
    setDraftQ(q)
    setDraftLocation(location)
  }, [q, location])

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

    searchServices(
      { q, location, category, type, pricing, booking, sort },
      { page, pageSize: PAGE_SIZE, signal: controller.signal },
    )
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
  }, [q, location, category, type, pricing, booking, sort, page, retryCount])

  const update = (patch) => writeFilters(navigate, filters, patch)

  function submitSearch(event) {
    event.preventDefault()
    update({ q: draftQ.trim(), location: draftLocation.trim(), page: 1 })
  }

  const resultsRef = useRef(null)
  const toolbarRef = useRef(null)

  function changePage(nextPage) {
    update({ page: nextPage })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }
  const stuck = useStickyShadow(toolbarRef)

  const totalPages = Math.max(1, Math.ceil((results.total || 0) / PAGE_SIZE))
  const activeFilterCount = [type, pricing, booking].filter(Boolean).length
  const hasActiveParams = Boolean(q || location || category || activeFilterCount)
  // Count-up on the results total (reduced motion: final value at once).
  const displayedTotal = useCountUp(status === 'ready' ? results.total || 0 : 0)
  const resultKey = `${q}|${location}|${category}|${type}|${pricing}|${booking}|${sort}|${page}`
  const categoryName = categories.find((item) => item.slug === category)?.name

  return (
    <main id="main" className="ln-wrap br-page">
      <div className="br-head">
        <div>
          <p className="ln-eyebrow">Browse services</p>
          <h1 className="br-title">Find a service</h1>
          <p className="ln-lede">
            {categoryName
              ? `${categoryName} from approved local professionals. Narrow by keyword, location or price.`
              : 'Search local services by keyword, location, or category.'}
          </p>
        </div>
      </div>

      <div ref={toolbarRef} className={`br-toolbar${stuck ? ' is-stuck' : ''}`}>
        <form onSubmit={submitSearch} className="br-searchbar" aria-label="Search services">
          <label className="br-searchbar__seg">
            <span className="br-searchbar__label">Service or provider</span>
            <span className="br-searchbar__field">
              <Search size={16} aria-hidden="true" />
              <input
                className="br-searchbar__input"
                type="search"
                value={draftQ}
                onChange={(event) => setDraftQ(event.target.value)}
                placeholder="Try plumbing, cleaning, or photography"
              />
            </span>
          </label>
          <label className="br-searchbar__seg">
            <span className="br-searchbar__label">Location</span>
            <span className="br-searchbar__field">
              <MapPin size={16} aria-hidden="true" />
              <input
                className="br-searchbar__input"
                type="search"
                value={draftLocation}
                onChange={(event) => setDraftLocation(event.target.value)}
                placeholder="City, town, or neighbourhood"
              />
            </span>
          </label>
          <button type="submit" className="ln-btn ln-btn--sky br-searchbar__submit">
            <Search size={16} aria-hidden="true" />
            <span>Search services</span>
          </button>
          <button
            type="button"
            className="br-filtertoggle"
            aria-expanded={filtersOpen}
            aria-controls="br-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <Icon name="sliders" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="br-filtertoggle__count" aria-label={`${activeFilterCount} active`}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </form>

        {filtersOpen && (
          <div id="br-filters" className="br-filters">
            <fieldset className="br-filters__group">
              <legend>Provider type</legend>
              {[
                ['', 'Any'],
                ['INDIVIDUAL', providerTypeLabels.INDIVIDUAL],
                ['BUSINESS', providerTypeLabels.BUSINESS],
              ].map(([value, label]) => (
                <label key={value || 'any'} className="br-choice">
                  <input
                    type="radio"
                    name="br-type"
                    value={value}
                    checked={type === value}
                    onChange={() => update({ type: value, page: 1 })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className="br-filters__group">
              <legend>Pricing</legend>
              {[
                ['', 'Any pricing'],
                ...Object.entries(pricingTypeLabels).map(([value, label]) => [value, label]),
              ].map(([value, label]) => (
                <label key={value || 'any'} className="br-choice">
                  <input
                    type="radio"
                    name="br-pricing"
                    value={value}
                    checked={pricing === value}
                    onChange={() => update({ pricing: value, page: 1 })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className="br-filters__group">
              <legend>Booking</legend>
              {[
                ['', 'Any booking'],
                ...Object.entries(bookingTypeLabels).map(([value, label]) => [value, label]),
              ].map(([value, label]) => (
                <label key={value || 'any'} className="br-choice">
                  <input
                    type="radio"
                    name="br-booking"
                    value={value}
                    checked={booking === value}
                    onChange={() => update({ booking: value, page: 1 })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
        )}

        <div className="br-chips-wrap">
          <nav aria-label="Browse categories">
            <CategoryChips
              categories={categories}
              loading={categoryStatus === 'loading'}
              active={category}
              preserve={{ q, location, type, pricing, booking, sort }}
            />
          </nav>
        </div>
      </div>

      <section ref={resultsRef} aria-labelledby="public-results-heading" style={{ scrollMarginTop: '13rem' }}>
        <div className="br-results-head">
          <div>
            <h2 id="public-results-heading">Explore services</h2>
            {status === 'ready' && (
              <p role="status">
                <span aria-hidden="true">
                  <strong>{displayedTotal}</strong>{' '}
                  {results.total === 1 ? 'service' : 'services'} found
                </span>
                <span className="visually-hidden">
                  {results.total} {results.total === 1 ? 'service' : 'services'} found
                </span>
              </p>
            )}
          </div>
          <label className="br-sort">
            <span>Sort by</span>
            <select value={sort} onChange={(event) => update({ sort: event.target.value, page: 1 })}>
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {status === 'loading' && (
          <div role="status" aria-busy="true">
            <span className="visually-hidden">Loading services…</span>
            <div className="br-grid" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="br-skel">
                  <div className="br-skel__media" />
                  <div className="br-skel__line" style={{ width: '55%' }} />
                  <div className="br-skel__line" style={{ width: '85%' }} />
                  <div className="br-skel__line" />
                </div>
              ))}
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="br-state" role="alert">
            <h3>We could not load services</h3>
            <p>{error?.message || 'Something went wrong while loading services.'}</p>
            <button
              type="button"
              className="ln-btn"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && results.total === 0 && (
          <div className="br-state">
            <span className="br-state__icon" aria-hidden="true">
              <Icon name="search" />
            </span>
            <h3>No services match these filters</h3>
            <p>Try another search or clear your filters.</p>
            {hasActiveParams && (
              <Link to="/services" className="ln-btn ln-btn--ghost">
                Clear filters
              </Link>
            )}
          </div>
        )}

        {status === 'ready' && results.items.length > 0 && (
          <>
            <div className="br-grid" key={resultKey}>
              {results.items.map((listing, index) => (
                <ListingCard
                  key={listing.id || listing.slug}
                  listing={listing}
                  categories={categories}
                  index={index}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="br-pager" aria-label="Service results pages">
                <button
                  type="button"
                  className="br-pager__btn"
                  disabled={page === 1}
                  onClick={() => changePage(page - 1)}
                >
                  <Icon name="chevron-left" />
                  Previous
                </button>
                <span className="br-pager__status" aria-live="polite">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  className="br-pager__btn"
                  disabled={page === totalPages}
                  onClick={() => changePage(page + 1)}
                >
                  Next
                  <Icon name="chevron-right" />
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  )
}

/** Category pills with a single indicator that slides to the active one. */
function CategoryChips({ categories, loading, active, preserve }) {
  const listRef = useRef(null)
  const activeRef = useRef(null)
  const [indicator, setIndicator] = useState({ x: 0, w: 0 })

  const hrefFor = (slug) => {
    const params = new URLSearchParams()
    Object.entries(preserve).forEach(([key, value]) => {
      if (!value) return
      if (key === 'sort' && value === 'recommended') return
      params.set(key, value)
    })
    if (slug) params.set('category', slug)
    else params.delete('category')
    const query = params.toString()
    return query ? `/services?${query}` : '/services'
  }

  useLayoutEffect(() => {
    const list = listRef.current
    const node = activeRef.current
    if (!list || !node) return undefined
    const measure = () => {
      setIndicator({ x: node.offsetLeft, w: node.offsetWidth })
      // Keep the active pill in view when the row scrolls on phones.
      const left = node.offsetLeft - list.offsetLeft
      if (left < list.scrollLeft || left + node.offsetWidth > list.scrollLeft + list.clientWidth) {
        list.scrollTo({ left: Math.max(0, left - 24), behavior: 'smooth' })
      }
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [active, categories.length, loading])

  return (
    <div ref={listRef} className="br-chips">
      {!loading && <span className="br-chips__ind" style={{ '--br-ind-x': `${indicator.x}px`, '--br-ind-w': `${indicator.w}px` }} aria-hidden="true" />}
      <Link
        ref={active ? null : activeRef}
        to={hrefFor('')}
        className="br-chip"
        aria-current={active ? undefined : 'true'}
      >
        All services
      </Link>
      {categories.map((item) => {
        const slug = item.slug || item.id
        const isActive = active === slug
        return (
          <Link
            key={slug}
            ref={isActive ? activeRef : null}
            to={hrefFor(slug)}
            className="br-chip"
            aria-current={isActive ? 'true' : undefined}
          >
            {item.name}
          </Link>
        )
      })}
    </div>
  )
}

function ListingCard({ listing, categories, index }) {
  const category = categories.find((item) => item.slug === listing.categorySlug)
  const areaAndLocation = [listing.area, listing.location].filter(Boolean).join(', ')
  const hasRating = typeof listing.rating === 'number'

  return (
    <article className="br-card" style={{ '--br-i': Math.min(index, 8) }}>
      <div className="br-card__media">
        {category?.image ? (
          <img
            src={category.image}
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="br-card__art" aria-hidden="true">
            <Icon name={category?.icon || 'briefcase'} />
          </div>
        )}
        <div className="br-card__badges">
          <span className="br-badge br-badge--cat">{category?.name || 'Service'}</span>
          {listing.bookingType === 'INSTANT' && (
            <span className="br-badge br-badge--instant">Instant booking</span>
          )}
        </div>
      </div>
      <div className="br-card__body">
        <h3 className="br-card__title">
          <Link to={`/services/${listing.slug}`}>{listing.title}</Link>
        </h3>
        {listing.summary && <p className="br-card__summary">{listing.summary}</p>}
        <div className="br-card__meta">
          <span>
            <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} />
            {listing.providerName}
          </span>
          {areaAndLocation && (
            <span>
              <Icon name="geo-alt" />
              {areaAndLocation}
            </span>
          )}
        </div>
        <div className="br-card__foot">
          <strong className="br-card__price">{formatPrice(listing.pricing)}</strong>
          <Link to={`/services/${listing.slug}`} className="br-card__go">
            View service
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <p className="br-card__note">
          {hasRating && (
            <span className="br-card__rating">
              <Star size={13} fill="currentColor" aria-hidden="true" />
              {listing.rating.toFixed(1)}
              <span className="visually-hidden"> out of 5 from</span>
              <span aria-hidden="true"> ({listing.reviewCount})</span>
            </span>
          )}
          {bookingTypeLabels[listing.bookingType] || ''}
        </p>
      </div>
    </article>
  )
}
