import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Icon from '../../components/common/Icon'
import usePageMeta from '../../hooks/usePageMeta'
import { fetchCategories, fetchServiceBySlug } from '../../services/catalogService'
import { formatPrice } from '../../utils/format'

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
    return <p role="status" aria-busy="true">Loading service…</p>
  }

  if (loadStatus === 'error' || !listing) {
    const isNotFound = error?.status === 404
    return (
      <div className="state-panel" role="alert">
        <h1 className="h4">{isNotFound ? 'Service not found' : 'We could not load this service'}</h1>
        <p className="text-muted">
          {isNotFound
            ? 'This service may have been removed or archived.'
            : error?.message || 'Something went wrong while loading this service.'}
        </p>
        <div className="d-flex flex-wrap gap-2">
          {!isNotFound && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </button>
          )}
          <Link to="/services" className="btn btn-outline-primary">
            Browse services
          </Link>
        </div>
      </div>
    )
  }

  const category = categories.find((item) => item.slug === listing.categorySlug)
  const areaAndLocation = [listing.area, listing.location].filter(Boolean).join(', ')
  const isSignedIn = status === 'authenticated' && Boolean(user)

  return (
    <div className="d-grid gap-4" style={{ maxWidth: '52rem' }}>
      <p className="mb-0">
        <Link to="/services" className="small text-decoration-none">
          <Icon name="arrow-left" /> Back to services
        </Link>
      </p>

      <article className="hg-card p-4 p-lg-5">
        <p className="small fw-semibold text-hg-blue mb-2">
          {category?.name || listing.categorySlug || 'Service'}
        </p>
        <h1 className="font-display h2 fw-bold mb-3">{listing.title}</h1>

        {listing.providerName && (
          <p className="mb-2">
            <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} />{' '}
            <span className="fw-semibold">{listing.providerName}</span>
          </p>
        )}
        {areaAndLocation && (
          <p className="text-muted mb-3">
            <Icon name="geo-alt" /> {areaAndLocation}
          </p>
        )}

        {listing.summary && <p className="mb-3">{listing.summary}</p>}
        {listing.description && <p className="mb-4">{listing.description}</p>}

        {Array.isArray(listing.included) && listing.included.length > 0 && (
          <div className="mb-4">
            <h2 className="h5 mb-2">What is included</h2>
            <ul className="mb-0">
              {listing.included.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pt-3 border-top">
          <strong className="fs-5">{formatPrice(listing.pricing)}</strong>
          {status === 'restoring' ? (
            <button type="button" className="btn btn-primary hg-submit" disabled>
              Book
            </button>
          ) : isSignedIn ? (
            // The booking flow lives in the dashboard app served at /dashboard.
            <a href="/dashboard/customers" className="btn btn-primary hg-submit">
              Book
            </a>
          ) : (
            <Link to="/auth/login" className="btn btn-primary hg-submit">
              Book
            </Link>
          )}
        </div>
      </article>
    </div>
  )
}
