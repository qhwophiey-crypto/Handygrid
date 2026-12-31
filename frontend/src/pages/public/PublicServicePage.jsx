import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Icon from '../../components/common/Icon'
import { MapPin, Star } from '../../components/common/LucideIcons.jsx'
import usePageMeta from '../../hooks/usePageMeta'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from '../../components/landing/Reveal'
import CheckIcon from '../../components/landing/CheckIcon'
import BookingPanel from '../../components/service-detail/BookingPanel'
import ProviderCard from '../../components/service-detail/ProviderCard'
import ReviewsPanel from '../../components/service-detail/ReviewsPanel'
import RelatedServices from '../../components/service-detail/RelatedServices'
import { fetchCategories, fetchServiceBySlug } from '../../services/catalogService'

function HeroArt({ category }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const progress = useScrollProgress(ref, { disabled: reduced, fromTop: true })

  return (
    <div
      ref={ref}
      className="sv-hero__art"
      style={{ '--sv-hero-p': progress }}
      aria-hidden="true"
    >
      {category?.image ? (
        <img src={category.image} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="sv-hero__glyph">
          <Icon name={category?.icon || 'briefcase'} />
        </span>
      )}
      <span className="sv-hero__ring" />
    </div>
  )
}

function ServiceDetailSkeleton() {
  return (
    <main id="main" className="ln-wrap sv-page">
      <div className="sv-skel" role="status" aria-busy="true">
        <span className="visually-hidden">Loading service...</span>
        <div className="sv-skel__crumbs" aria-hidden="true" />
        <div className="sv-skel__hero" aria-hidden="true">
          <div className="sv-skel__lines">
            <span style={{ width: '32%' }} />
            <span style={{ width: '86%' }} />
            <span style={{ width: '62%' }} />
            <span style={{ width: '74%' }} />
          </div>
          <div className="sv-skel__art" />
        </div>
        <div className="sv-skel__layout" aria-hidden="true">
          <div className="sv-skel__card sv-skel__card--rail" />
          <div className="sv-skel__stack">
            <div className="sv-skel__card" />
            <div className="sv-skel__card sv-skel__card--short" />
          </div>
        </div>
      </div>
    </main>
  )
}

export default function PublicServicePage() {
  const { slug } = useParams()
  const { status, user } = useAuth()
  const [listing, setListing] = useState(null)
  const [categories, setCategories] = useState([])
  const [loadStatus, setLoadStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  usePageMeta({
    title: listing?.title || 'Service',
    description: listing?.summary || listing?.description || '',
  })

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setLoadStatus('loading')
    setError(null)
    setListing(null)

    fetchCategories({ signal: controller.signal })
      .then((list) => {
        if (active) setCategories(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) setCategories([])
      })

    fetchServiceBySlug(slug, { signal: controller.signal })
      .then((service) => {
        if (active) {
          setListing(service)
          setLoadStatus('ready')
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError)
          setLoadStatus('error')
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [slug, retryCount])

  if (loadStatus === 'loading') {
    return <ServiceDetailSkeleton />
  }

  if (loadStatus === 'error' || !listing) {
    const isNotFound = error?.status === 404
    return (
      <main id="main" className="ln-wrap sv-page">
        <div className="sv-state" role="alert">
          <span className="sv-state__icon" aria-hidden="true">
            <Icon name={isNotFound ? 'compass' : 'exclamation-triangle'} />
          </span>
          <p className="ln-eyebrow">{isNotFound ? '404' : 'Something went wrong'}</p>
          <h1 className="sv-state__title">
            {isNotFound ? 'Service not found' : 'We could not load this service'}
          </h1>
          <p className="sv-state__copy">
            {isNotFound
              ? 'This service may have been removed or archived. Browse other services to keep going.'
              : error?.message || 'Something went wrong while loading this service.'}
          </p>
          <div className="sv-state__actions">
            {!isNotFound && (
              <button
                type="button"
                className="ln-btn"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
                <Icon name="arrow-clockwise" />
              </button>
            )}
            <Link
              to="/services"
              className={`ln-btn${!isNotFound ? ' ln-btn--ghost' : ''}`}
            >
              Browse services
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const category = categories.find((item) => item.slug === listing.categorySlug)
  const categoryName = category?.name || listing.categorySlug || 'Service'
  const providerName = listing.providerName || 'HandyGrid Provider'
  const areaAndLocation = [listing.area, listing.location].filter(Boolean).join(', ') || 'Ghana'
  const reviewCount = Number(listing.reviewCount) || 0
  const hasRating =
    typeof listing.rating === 'number' && Number.isFinite(listing.rating) && listing.rating > 0
  const included = Array.isArray(listing.included)
    ? listing.included.filter((item) => typeof item === 'string' && item.trim())
    : []
  const description = typeof listing.description === 'string' ? listing.description.trim() : ''
  const isSignedIn = status === 'authenticated' && Boolean(user)
  const providerIcon = listing.providerType === 'BUSINESS' ? 'building' : 'person'

  return (
    <main id="main" className="ln-wrap sv-page">
      <nav className="sv-crumbs" aria-label="Breadcrumb">
        <Link to="/services" className="sv-crumbs__back">
          <Icon name="arrow-left" />
          <span>Back to services</span>
        </Link>
        <span className="sv-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="sv-crumbs__current" aria-current="page">
          Service details
        </span>
      </nav>

      <Reveal as="header" className="sv-hero">
        <div className="sv-hero__copy">
          <p className="sv-hero__pill">
            <span className="sv-hero__pill-icon" aria-hidden="true">
              <Icon name={category?.icon || 'briefcase'} />
            </span>
            {categoryName}
          </p>
          <h1 className="sv-hero__title">{listing.title}</h1>
          <ul className="sv-hero__meta">
            <li>
              <Icon name={providerIcon} />
              <span>{providerName}</span>
            </li>
            <li>
              <MapPin size={16} aria-hidden="true" />
              <span>{areaAndLocation}</span>
            </li>
          </ul>
          {listing.summary && <p className="sv-hero__summary">{listing.summary}</p>}
          {hasRating && (
            <span
              className="sv-hero__rating"
              role="img"
              aria-label={`Rated ${listing.rating.toFixed(1)} out of 5${
                reviewCount > 0 ? ` from ${reviewCount} review${reviewCount === 1 ? '' : 's'}` : ''
              }`}
            >
              <Star size={14} fill="currentColor" aria-hidden="true" />
              <strong aria-hidden="true">{listing.rating.toFixed(1)}</strong>
              {reviewCount > 0 && (
                <span aria-hidden="true">
                  from {reviewCount} review{reviewCount === 1 ? '' : 's'}
                </span>
              )}
            </span>
          )}
        </div>
        <HeroArt category={category} />
      </Reveal>

      <div className="sv-layout">
        <aside className="sv-rail" aria-label="Booking">
          <BookingPanel
            listing={listing}
            status={status}
            isSignedIn={isSignedIn}
            slug={slug}
          />
        </aside>

        <div className="sv-main">
          {(description || listing.summary) && (
            <Reveal
              as="section"
              className="sv-section sv-overview"
              aria-labelledby="sv-overview-title"
            >
              <p className="ln-eyebrow">Overview</p>
              <h2 id="sv-overview-title" className="sv-section-title">
                About this service
              </h2>
              <p className="sv-overview__text">{description || listing.summary}</p>
            </Reveal>
          )}

          {included.length > 0 && (
            <Reveal
              as="section"
              className="sv-section sv-included"
              aria-labelledby="sv-included-title"
              delay={60}
            >
              <p className="ln-eyebrow">What you get</p>
              <h2 id="sv-included-title" className="sv-section-title">
                What is included
              </h2>
              <ul className="sv-included__list">
                {included.map((item, index) => (
                  <li key={`${item}-${index}`} className="sv-included__item">
                    <span className="sv-included__check" aria-hidden="true">
                      <CheckIcon size={14} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}

          <Reveal delay={80}>
            <ProviderCard listing={listing} />
          </Reveal>

          {listing.providerUserId && (
            <Reveal delay={100}>
              <ReviewsPanel providerUserId={listing.providerUserId} />
            </Reveal>
          )}

          <Reveal delay={120}>
            <RelatedServices
              categorySlug={listing.categorySlug}
              currentSlug={listing.slug}
            />
          </Reveal>
        </div>
      </div>
    </main>
  )
}
