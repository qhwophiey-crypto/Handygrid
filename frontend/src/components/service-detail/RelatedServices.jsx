import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { MapPin, Star } from '../common/LucideIcons.jsx'
import { searchServices } from '../../services/catalogService'
import { bookingTypeLabels, formatPrice } from '../../utils/format'

/**
 * Related services strip for the v7 service detail page. Uses the existing
 * public search endpoint scoped to the same category, excludes the service
 * currently open, and hides itself when there is nothing real to show.
 */
export default function RelatedServices({ categorySlug, currentSlug }) {
  const headingId = useId()
  const [items, setItems] = useState([])
  const [status, setStatus] = useState(categorySlug ? 'loading' : 'hidden')

  useEffect(() => {
    if (!categorySlug) {
      setItems([])
      setStatus('hidden')
      return undefined
    }
    const controller = new AbortController()
    setStatus('loading')
    ;(async () => {
      try {
        const result = await searchServices(
          { category: categorySlug },
          { pageSize: 6, signal: controller.signal },
        )
        if (controller.signal.aborted) return
        const related = (Array.isArray(result?.items) ? result.items : [])
          .filter((item) => item?.slug && item.slug !== currentSlug)
          .slice(0, 4)
        setItems(related)
        setStatus(related.length > 0 ? 'ready' : 'hidden')
      } catch (error) {
        if (controller.signal.aborted || error?.code === 'REQUEST_CANCELLED') return
        setItems([])
        setStatus('hidden')
      }
    })()
    return () => controller.abort()
  }, [categorySlug, currentSlug])

  if (!categorySlug || status === 'hidden') return null

  if (status === 'loading') {
    return (
      <div className="sv-related sv-related--loading" role="status">
        <span className="visually-hidden">Loading related services...</span>
        <div className="sv-related__grid" aria-hidden="true">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="sv-related__skel">
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <section className="sv-related" aria-labelledby={headingId}>
      <div className="sv-related__head">
        <p className="ln-eyebrow">Keep exploring</p>
        <h2 id={headingId} className="sv-section-title">
          Related services
        </h2>
      </div>
      <div className="sv-related__grid">
        {items.map((item) => {
          const location = [item.area, item.location].filter(Boolean).join(', ')
          const hasRating = typeof item.rating === 'number'
          return (
            <article key={item.id || item.slug} className="sv-related__card">
              <div className="sv-related__top">
                <span className="sv-related__tag">
                  {bookingTypeLabels[item.bookingType] || 'Service'}
                </span>
              </div>
              <h3 className="sv-related__title">
                <Link to={`/services/${item.slug}`}>{item.title}</Link>
              </h3>
              {item.summary && <p className="sv-related__summary">{item.summary}</p>}
              <div className="sv-related__meta">
                {item.providerName && <span>{item.providerName}</span>}
                {location && (
                  <span>
                    <MapPin size={13} aria-hidden="true" />
                    {location}
                  </span>
                )}
              </div>
              <div className="sv-related__foot">
                <strong>
                  {item.pricing ? formatPrice(item.pricing) : 'Quote on request'}
                </strong>
                {hasRating && (
                  <span className="sv-related__rating">
                    <Star size={13} fill="currentColor" aria-hidden="true" />
                    {item.rating.toFixed(1)}
                  </span>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
