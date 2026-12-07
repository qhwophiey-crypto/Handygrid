/**
 * Owner: Member 3 (Customer UI) & Member 7 (Categories/Services)
 * Purpose: Service Category route (/services/:categorySlug) pre-selecting the category
 * and rendering the preferred handy-grid directory view.
 */
import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { SERVICE_CATEGORIES } from '../../data/marketplaceData.js';
import { useMarketplace } from '../../context/AuthContext.jsx';
import BrowseServicesPage from './BrowseServicesPage.jsx';

export default function ServiceCategoryPage() {
  const { categorySlug } = useParams();
  const { setActiveCategory } = useMarketplace();

  useEffect(() => {
    if (!categorySlug) return;
    const match = SERVICE_CATEGORIES.find(
      (cat) =>
        cat.slug.toLowerCase() === categorySlug.toLowerCase() ||
        cat.id.toLowerCase() === categorySlug.toLowerCase()
    );
    if (match) {
      setActiveCategory(match.id);
    }
  }, [categorySlug, setActiveCategory]);

  return <BrowseServicesPage />;
}
