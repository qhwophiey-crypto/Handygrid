/**
 * Owner: Member 3 (Customer UI) & Member 7 (Search)
 * Purpose: Browse Services & Verified Professionals directory page (/services)
 * matching the preferred handy-grid layout and style.
 */
import React from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { GHANA_LOCALITIES } from '../../data/marketplaceData.js';
import FeaturedProvidersSection from '../../components/marketplace/FeaturedProvidersSection.jsx';
import CategoriesSection from '../../components/marketplace/CategoriesSection.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function BrowseServicesPage() {
  usePageMeta({
    title: 'Explore Services & Verified Professionals',
    description:
      'Search and filter verified plumbers, electricians, cleaners, mechanics, stylists, tutors, and caterers across Takoradi and environs.',
  });

  const {
    searchQuery,
    setSearchQuery,
    selectedLocation,
    setSelectedLocation,
    activeCategory,
    setActiveCategory,
    filteredProviders,
    handleResetFilters,
    setProfileProvider,
    setBookingProvider,
  } = useMarketplace();

  const handleSelectCategory = (category) => {
    setActiveCategory(category);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            Takoradi & Environs Directory
          </p>
          <h1 className="font-display h1 fw-bold text-white mb-4">
            Explore Services & Verified Professionals
          </h1>
          <div className="bg-white rounded-4 p-2 shadow d-flex flex-column flex-md-row gap-2 hg-max-w-xl">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plumbing, electrical, cleaning, barber..."
              aria-label="Search service or specialist"
              className="form-control border-0 shadow-none"
            />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              aria-label="Filter by Takoradi locality"
              className="form-select border-0 shadow-none hg-select-loc"
            >
              {GHANA_LOCALITIES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <FeaturedProvidersSection
        providers={filteredProviders}
        activeCategory={activeCategory}
        searchQuery={searchQuery}
        selectedLocation={selectedLocation}
        onSelectCategory={setActiveCategory}
        onResetFilters={handleResetFilters}
        onViewProfile={(provider) => setProfileProvider(provider)}
        onBookProvider={(provider) => setBookingProvider(provider)}
      />

      <CategoriesSection
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
      />
    </>
  );
}
