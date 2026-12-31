import { useId } from 'react'
import Icon from '../common/Icon'
import { MapPin, Star } from '../common/LucideIcons.jsx'
import { providerTypeLabels } from '../../utils/format'

function initialsFor(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'HG'
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

/**
 * Real provider profile card for the v7 service detail page. Renders only
 * fields the catalog API actually returns and falls back honestly when a
 * provider profile is incomplete.
 */
export default function ProviderCard({ listing }) {
  const headingId = useId()
  const name = listing.providerName || 'HandyGrid Provider'
  const location = [listing.area, listing.location].filter(Boolean).join(', ') || 'Ghana'
  const typeLabel = providerTypeLabels[listing.providerType] || ''
  const years = listing.providerYearsExperience
  const completedJobs = listing.providerCompletedJobs
  const reviewCount = Number(listing.reviewCount) || 0
  const hasRating =
    typeof listing.rating === 'number' && Number.isFinite(listing.rating) && listing.rating > 0
  const ratingLabel = hasRating
    ? `Rated ${listing.rating.toFixed(1)} out of 5${
        reviewCount > 0 ? ` from ${reviewCount} review${reviewCount === 1 ? '' : 's'}` : ''
      }`
    : ''

  return (
    <section className="sv-provider" aria-labelledby={headingId}>
      <p className="ln-eyebrow">Your provider</p>
      <h2 id={headingId} className="sv-section-title">
        Meet your provider
      </h2>

      <div className="sv-provider__card">
        <div className="sv-provider__avatar" aria-hidden="true">
          {initialsFor(name)}
        </div>

        <div className="sv-provider__body">
          <div className="sv-provider__top">
            <div>
              <h3 className="sv-provider__name">{name}</h3>
              {listing.providerHeadline && (
                <p className="sv-provider__headline">{listing.providerHeadline}</p>
              )}
            </div>
            {hasRating && (
              <span className="sv-provider__rating" role="img" aria-label={ratingLabel}>
                <Star size={14} fill="currentColor" aria-hidden="true" />
                <span aria-hidden="true">{listing.rating.toFixed(1)}</span>
                {reviewCount > 0 && (
                  <span className="sv-provider__rating-count" aria-hidden="true">
                    {reviewCount} review{reviewCount === 1 ? '' : 's'}
                  </span>
                )}
              </span>
            )}
          </div>

          <ul className="sv-provider__facts">
            {typeLabel && (
              <li>
                <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} />
                <span>{typeLabel}</span>
              </li>
            )}
            <li>
              <MapPin size={14} aria-hidden="true" />
              <span>{location}</span>
            </li>
            {listing.providerBusinessName && (
              <li>
                <Icon name="briefcase" />
                <span>{listing.providerBusinessName}</span>
              </li>
            )}
            {years != null && Number(years) > 0 && (
              <li>
                <Icon name="hourglass-split" />
                <span>
                  {years} {Number(years) === 1 ? 'year' : 'years'} experience
                </span>
              </li>
            )}
            {completedJobs != null && Number(completedJobs) >= 0 && (
              <li>
                <Icon name="patch-check" />
                <span>
                  {completedJobs} {Number(completedJobs) === 1 ? 'job' : 'jobs'} completed
                </span>
              </li>
            )}
          </ul>

          {listing.providerBiography && (
            <p className="sv-provider__bio">{listing.providerBiography}</p>
          )}
        </div>
      </div>
    </section>
  )
}
