/**
 * Owner: Member 3 (Customer UI) & Member 2 (Design System)
 * Purpose: Service listing card. Displays the category's visual and clearly marks
 * all sample content.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import VisualPlaceholder from '../common/VisualPlaceholder.jsx';
import { getCategoryBySlug } from '../../data/categories.js';
import { bookingTypeLabels, formatPrice, pricingTypeLabels, providerTypeLabels } from '../../utils/format.js';

export function listingPath(listing) {
  return `/services/${listing.categorySlug}/${listing.slug}`;
}

export default function ListingCard({ listing, headingLevel = 3 }) {
  const category = getCategoryBySlug(listing.categorySlug);
  const Heading = `h${headingLevel}`;
  const tone = (Number(listing.id.replace(/\D/g, '')) % 3) + 1;

  return (
    <article className="hg-card hg-card-interactive listing-card">
      <div className="position-relative">
        <VisualPlaceholder
          src={category?.image}
          alt={category?.imageAlt || `${listing.title} illustrative visual`}
          icon={category?.icon || 'briefcase'}
          tone={tone}
        />
        <div className="listing-card-badges">
          <StatusBadge variant="sample">Sample listing</StatusBadge>
          <StatusBadge variant="neutral" icon={listing.bookingType === 'INSTANT' ? 'lightning-charge' : 'send'}>
            {bookingTypeLabels[listing.bookingType]}
          </StatusBadge>
        </div>
      </div>

      <div className="listing-card-body">
        <p className="small text-muted mb-0 fw-650">{category?.name}</p>
        <Heading className="listing-card-title">
          <Link to={listingPath(listing)} className="stretched-link">
            {listing.title}
          </Link>
        </Heading>
        <p className="listing-card-provider">
          <span>
            <Icon name={listing.providerType === 'BUSINESS' ? 'building' : 'person'} /> {listing.providerName}
            <span className="visually-hidden"> ({providerTypeLabels[listing.providerType]})</span>
          </span>
          <span>
            <Icon name="geo-alt" /> {listing.area}, {listing.location}
          </span>
        </p>
        <p className="listing-card-summary">{listing.summary}</p>
        <span className="rating">
          <Icon name="star-fill" />
          <span>
            {listing.rating.toFixed(1)}
            <span className="visually-hidden"> out of 5,</span>
          </span>
          <span className="rating-count">({listing.reviewCount} sample reviews)</span>
        </span>

        <div className="listing-card-footer">
          <div className="listing-price">
            <small>{pricingTypeLabels[listing.pricing.type]} · sample</small>
            {formatPrice(listing.pricing)}
          </div>
          <span className="listing-card-cta" aria-hidden="true">
            View service <Icon name="arrow-right" />
          </span>
        </div>
      </div>
    </article>
  );
}
