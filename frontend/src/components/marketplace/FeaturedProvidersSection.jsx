/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Featured Service Providers directory section with category tabs, cards,
 * View Profile modal trigger, and Book Now modal trigger.
 */
import React from 'react';
import { RotateCcw, Star } from '../common/LucideIcons.jsx';
import { DEFAULT_LOCALITY } from '../../data/marketplaceData.js';
import { ResilientImage } from '../common/ResilientImage.jsx';

const FILTER_TABS = [
  'All',
  'Plumbing',
  'Electrical',
  'Beauty & Grooming',
  'Automotive',
  'Home Repairs',
  'Cleaning',
  'Catering',
  'Tutoring',
];

export function FeaturedProvidersSection({
  providers,
  activeCategory,
  searchQuery,
  selectedLocation,
  onSelectCategory,
  onResetFilters,
  onViewProfile,
  onBookProvider,
}) {
  const hasActiveFilters =
    activeCategory !== 'All' ||
    searchQuery.trim() !== '' ||
    selectedLocation !== DEFAULT_LOCALITY;

  // Spotlight hover (app.scss .hg-spot): track the pointer on the card
  // and publish it as --spot-x / --spot-y for the radial glow.
  function handleSpotMove(event) {
    const card = event.currentTarget;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty(
      '--spot-x',
      `${(((event.clientX - bounds.left) / bounds.width) * 100).toFixed(1)}%`,
    );
    card.style.setProperty(
      '--spot-y',
      `${(((event.clientY - bounds.top) / bounds.height) * 100).toFixed(1)}%`,
    );
  }

  return (
    <section id="providers" className="section-blue-tint py-5 border-top border-bottom border-hg-blue">
      <div className="container-xl px-3 px-lg-4 py-lg-4">
        <div className="d-flex flex-column flex-lg-row align-items-start align-items-lg-end justify-content-between gap-3 mb-4">
          <div>
            <p className="small fw-semibold text-hg-blue mb-1">Vetted Local Talent</p>
            <h2 className="font-display h2 fw-bold text-hg-navy mb-2">
              Featured Service Providers
            </h2>
            <p className="text-secondary mb-0">
              Every listed professional is Ghana Card verified, trade-checked, and reviewed by real customers.
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="btn hg-btn-outline d-inline-flex align-items-center gap-2 px-3 py-2 text-nowrap flex-shrink-0"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter professionals by service category"
          className="nav nav-pills bg-white border rounded-3 p-1 mb-4 flex-nowrap overflow-auto gap-1"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeCategory === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectCategory(tab)}
                className={`nav-link text-nowrap small fw-medium px-3 py-2 ${
                  isActive ? 'active hg-btn-primary' : 'text-secondary'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {hasActiveFilters && (
          <p className="mb-4 small text-secondary tabular-nums">
            Showing <span className="fw-semibold text-hg-navy">{providers.length}</span>{' '}
            {providers.length === 1 ? 'professional' : 'professionals'}
            {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
            {selectedLocation !== DEFAULT_LOCALITY ? ` near ${selectedLocation}` : ''}
            {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
          </p>
        )}

        {providers.length === 0 ? (
          <div className="bg-white border rounded-4 p-5 text-center mx-auto hg-max-w-md">
            <h3 className="font-display h5 fw-semibold text-hg-navy">
              No professionals match this exact filter
            </h3>
            <p className="mt-2 small text-secondary">
              Try clearing your locality or search keyword to view all verified HANDY GRID specialists.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="btn hg-btn-primary mt-3 px-4 py-2"
            >
              View All Professionals
            </button>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
            {providers.map((provider) => (
              <div key={provider.id} className="col">
                <article
                  className="hg-card hg-spot h-100 overflow-hidden d-flex flex-column justify-content-between"
                  onMouseMove={handleSpotMove}
                >
                  <div>
                    <div className="hg-provider-photo-wrap">
                      <ResilientImage
                        src={provider.image}
                        alt={`${provider.name}, ${provider.category} specialist in ${provider.locality}`}
                        initials={provider.initials}
                        subtitle={provider.category}
                      />
                    </div>

                    <div className="p-3 p-lg-4">
                      <div className="d-flex align-items-center justify-content-between gap-2 small">
                        <span className="text-truncate fw-medium text-hg-blue">
                          {provider.category}
                        </span>
                        <span className="d-inline-flex align-items-center gap-1 flex-shrink-0 text-hg-navy fw-semibold tabular-nums">
                          <Star size={14} fill="var(--hg-primary)" color="var(--hg-primary)" aria-hidden="true" />
                          <span>{provider.rating.toFixed(1)}</span>
                          <span className="fw-normal text-secondary">
                            ({provider.reviewCount})
                          </span>
                        </span>
                      </div>

                      <h3 className="mt-2 font-display h5 fw-semibold text-hg-navy text-truncate mb-1">
                        {provider.name}
                      </h3>

                      <p className="small text-secondary text-truncate mb-2">
                        {provider.locality}
                      </p>

                      <p className="small text-body lh-base line-clamp-2 mb-0">
                        {provider.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-3 px-lg-4 pb-3 pb-lg-4 pt-3 border-top border-light-subtle">
                    <div className="d-flex align-items-center justify-content-between mb-3 small text-secondary tabular-nums">
                      <span>{provider.yearsExperience} yrs experience</span>
                      <span>{provider.completedJobs} jobs</span>
                    </div>

                    <div className="row g-2">
                      <div className="col-6">
                        <button
                          type="button"
                          onClick={() => onViewProfile(provider)}
                          className="btn btn-sm hg-btn-outline w-100 py-2 text-nowrap"
                        >
                          View Profile
                        </button>
                      </div>
                      <div className="col-6">
                        <button
                          type="button"
                          onClick={() => onBookProvider(provider)}
                          className="btn btn-sm hg-btn-primary w-100 py-2 text-nowrap"
                        >
                          Book Now
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default FeaturedProvidersSection;
