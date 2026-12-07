/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Provider/Service detail route (/services/:categorySlug/:listingSlug) opening
 * the provider profile modal or directory view in the preferred handy-grid style.
 */
import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { FEATURED_PROVIDERS } from '../../data/marketplaceData.js';
import { useMarketplace } from '../../context/AuthContext.jsx';
import BrowseServicesPage from './BrowseServicesPage.jsx';

export default function ServiceDetailPage() {
  const { listingSlug } = useParams();
  const { setProfileProvider } = useMarketplace();

  useEffect(() => {
    if (!listingSlug) return;
    const found = FEATURED_PROVIDERS.find((p) => p.id === listingSlug);
    if (found) {
      setProfileProvider(found);
    }
  }, [listingSlug, setProfileProvider]);

  return <BrowseServicesPage />;
}
