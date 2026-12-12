/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Hero section with search bar, technician photo, escrow badge, and trust metrics strip.
 */
import React from 'react';
import { MapPin, Search, Shield, ShieldCheck } from '../common/LucideIcons.jsx';
import { GHANA_LOCALITIES } from '../../data/marketplaceData.js';
import { ResilientImage } from '../common/ResilientImage.jsx';
import { assetUrl } from '../../utils/assetUrl.js';

const TRUST_METRICS = [
  { value: '1,100+', label: 'Verified local pros in Takoradi & environs' },
  { value: '9,400+', label: 'Completed home & business bookings' },
  { value: '16 Trades', label: 'Covering Sekondi-Takoradi & Tarkwa' },
  { value: '4.9 / 5', label: 'Average verified customer rating' },
];

export function HeroSection({
  searchQuery,
  selectedLocation,
  onSearchQueryChange,
  onLocationChange,
  onSubmitSearch,
  searchInputRef,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <section id="home" className="hero-blue-canvas py-5 text-white">
      <div className="container-xl px-3 px-lg-4 py-lg-3">
        <div className="row align-items-center g-4 g-lg-5">
          <div className="col-lg-7">
            <div className="hg-eyebrow-pill mb-4">
              <ShieldCheck size={16} className="text-hg-blue-light flex-shrink-0" aria-hidden="true" />
              <span>Verified pros in Takoradi, Sekondi, Tarkwa & beyond</span>
            </div>

            <h1 className="hero-display-title font-display fw-bold text-white mb-4">
              Find Trusted
              <br />
              Professionals.
              <br />
              Get Things Done.
            </h1>

            <p className="fs-6 text-hg-ice lh-base mb-4 hg-max-w-md">
              From everyday home repairs to professional services, HANDY GRID connects you with reliable, approved experts around you. Compare reviews, chat directly with providers, and pay securely when the job is done.
            </p>

            <form
              onSubmit={handleFormSubmit}
              aria-label="Search local services"
              className="hg-search-bar d-flex flex-column flex-md-row align-items-stretch align-items-md-center gap-2"
            >
              <div className="flex-grow-1 px-3 py-1">
                <label htmlFor="hero-service-input" className="hg-search-label">
                  Service
                </label>
                <div className="d-flex align-items-center gap-2">
                  <Search size={16} className="text-hg-blue flex-shrink-0" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    id="hero-service-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    placeholder="Plumbing, electrical, barber..."
                    className="form-control hg-search-input"
                  />
                </div>
              </div>

              <div className="d-none d-md-block hg-search-divider" aria-hidden="true" />

              <div className="px-3 py-1 flex-shrink-0 border-top border-md-0 pt-2 pt-md-1">
                <label htmlFor="hero-location-select" className="hg-search-label">
                  Location
                </label>
                <div className="d-flex align-items-center gap-2">
                  <MapPin size={16} className="text-hg-blue flex-shrink-0" aria-hidden="true" />
                  <select
                    id="hero-location-select"
                    value={selectedLocation}
                    onChange={(e) => onLocationChange(e.target.value)}
                    className="form-select hg-search-input pe-4"
                  >
                    {GHANA_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="btn hg-btn-primary px-4 py-3 text-nowrap flex-shrink-0"
              >
                Search
              </button>
            </form>
          </div>

          <div className="col-lg-5">
            <div className="hg-hero-photo-frame">
              <ResilientImage
                src={assetUrl('images/hero_real_human_takoradi_1794929542762.jpg')}
                alt="Verified Ghanaian technician smiling while installing a modern brass faucet in a Takoradi home"
                initials="HG"
                subtitle="Verified Technician in Takoradi"
              />

              <div className="hg-escrow-badge d-flex align-items-center gap-3">
                <div className="hg-escrow-icon">
                  <Shield size={16} fill="#2563EB" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display small fw-semibold text-hg-navy mb-0 lh-sm">
                    Escrow-secured
                  </p>
                  <p className="text-secondary mb-0 lh-sm mt-1 hg-escrow-sub">
                    funds released on approval
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hg-metrics-strip mt-5">
          <div className="row g-4">
            {TRUST_METRICS.map((metric) => (
              <div key={metric.value} className="col-6 col-lg-3">
                <p className="font-display fs-3 fw-bold text-white mb-1 tabular-nums">
                  {metric.value}
                </p>
                <p className="small text-hg-ice mb-0">{metric.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
