/**
 * Owner: Member 4 (Provider UI) & Member 2 (Design System)
 * Purpose: For Providers page (/for-providers) matching the preferred handy-grid layout and style.
 */
import React from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import TrustAndProviderSections from '../../components/marketplace/TrustAndProviderSections.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function ForProvidersPage() {
  usePageMeta({
    title: 'For Providers — Grow Your Trade Across Takoradi, Sekondi & Tarkwa',
    description:
      'Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer on HANDY GRID.',
  });

  const { setShowProviderApply } = useMarketplace();

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            For Skilled Artisans & Specialists
          </p>
          <h1 className="font-display h1 fw-bold text-white hg-max-w-lg mb-3">
            Grow Your Trade Across Takoradi, Sekondi & Tarkwa
          </h1>
          <p className="text-hg-ice hg-max-w-md mb-0">
            Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer.
          </p>
        </div>
      </section>
      <TrustAndProviderSections
        onOpenProviderApply={() => setShowProviderApply(true)}
      />
    </>
  );
}
