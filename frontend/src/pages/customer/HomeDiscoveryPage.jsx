/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Public Home page matching the preferred handy-grid layout and style.
 */
import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';
import { ArrowRight } from '../../components/common/LucideIcons.jsx';
import HeroSection from '../../components/marketplace/HeroSection.jsx';
import CategoriesSection from '../../components/marketplace/CategoriesSection.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function HomeDiscoveryPage() {
  usePageMeta({
    title: 'Trusted Local Service Professionals in Takoradi & Environs',
    description:
      'Find verified plumbers, electricians, cleaners, mechanics, stylists, tutors, and caterers across Takoradi, Sekondi, Anaji, and surrounding environs.',
  });

  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const {
    searchQuery,
    setSearchQuery,
    selectedLocation,
    setSelectedLocation,
    activeCategory,
    setActiveCategory,
  } = useMarketplace();

  const handleSelectCategory = (category) => {
    setActiveCategory(category);
    navigate('/services');
  };

  const handleSearchSubmit = () => {
    navigate('/services');
  };

  return (
    <>
      <HeroSection
        searchQuery={searchQuery}
        selectedLocation={selectedLocation}
        onSearchQueryChange={setSearchQuery}
        onLocationChange={setSelectedLocation}
        onSubmitSearch={handleSearchSubmit}
        searchInputRef={searchInputRef}
      />

      <CategoriesSection
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
      />

      <section className="py-5 bg-white">
        <div className="container-xl px-3 px-lg-4">
          <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4 bg-hg-soft border border-hg-blue rounded-4 p-4 p-md-5">
            <div>
              <h2 className="font-display h4 fw-bold text-hg-navy mb-1">
                Ready to Browse Verified Professionals in Takoradi?
              </h2>
              <p className="small text-secondary mb-0">
                Explore all 16 local trades or check how our Mobile Money escrow booking works.
              </p>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => navigate('/services')}
                className="btn hg-btn-primary d-inline-flex align-items-center gap-2 px-4 py-2 text-nowrap"
              >
                <span>Explore Professionals</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="btn hg-btn-outline px-4 py-2 text-nowrap"
              >
                How It Works
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
