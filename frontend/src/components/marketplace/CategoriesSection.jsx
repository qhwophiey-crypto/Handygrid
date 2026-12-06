/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Popular Service Categories grid matching handy-grid layout and style.
 */
import React, { useState } from 'react';
import {
  CATEGORY_ICON_MAP,
  ChevronDown,
  ChevronUp,
  Droplets,
} from '../common/LucideIcons.jsx';
import { SERVICE_CATEGORIES } from '../../data/marketplaceData.js';

export function CategoriesSection({ activeCategory, onSelectCategory }) {
  const [showAll, setShowAll] = useState(false);

  const visibleCategories = showAll
    ? SERVICE_CATEGORIES
    : SERVICE_CATEGORIES.filter((cat) => !cat.isExtended);

  return (
    <section id="services" className="section-blue-tint py-5 border-bottom border-hg-blue">
      <div className="container-xl px-3 px-lg-4 py-lg-4">
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-end justify-content-between gap-3 mb-4 mb-lg-5">
          <div>
            <h2 className="font-display h2 fw-bold text-hg-navy mb-2">
              Popular Service Categories
            </h2>
            <p className="text-body mb-0">
              Select a category to browse vetted professionals available in your neighbourhood today.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="btn hg-btn-outline d-inline-flex align-items-center gap-2 px-4 py-2 text-nowrap flex-shrink-0"
          >
            <span>{showAll ? 'Show Core Services' : 'View All Services'}</span>
            {showAll ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>
        </div>

        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
          {visibleCategories.map((category) => {
            const Icon = CATEGORY_ICON_MAP[category.iconName] || Droplets;
            const isSelected = activeCategory === category.id;

            return (
              <div key={category.id} className="col">
                <button
                  type="button"
                  onClick={() => onSelectCategory(category.id)}
                  className={`hg-card w-100 h-100 text-start p-4 d-flex flex-column justify-content-between ${
                    isSelected ? 'selected' : ''
                  }`}
                >
                  <div>
                    <div className="hg-icon-box">
                      <Icon size={20} aria-hidden="true" />
                    </div>

                    <h3 className="mt-3 font-display h5 fw-semibold text-hg-navy mb-2">
                      {category.name}
                    </h3>

                    <p className="small text-secondary lh-base line-clamp-2 mb-0">
                      {category.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-3 border-top border-light-subtle d-flex align-items-center justify-content-between small text-secondary tabular-nums w-100">
                    <span>{category.providerCount} verified pros</span>
                    <span className="fw-semibold text-hg-blue">Explore</span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default CategoriesSection;
