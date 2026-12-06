/**
 * Owner: Member 2 (Design System) & Member 3 (Customer UI)
 * Purpose: About HANDY GRID page (/about) matching the preferred handy-grid layout and style.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';
import TrustAndProviderSections from '../../components/marketplace/TrustAndProviderSections.jsx';
import TestimonialsAndCtaSection from '../../components/marketplace/TestimonialsAndCtaSection.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function AboutPage() {
  usePageMeta({
    title: 'About HANDY GRID — Raising Trust & Reliability Across Sekondi-Takoradi',
    description:
      'Learn how HANDY GRID brings verified profiles, Mobile Money escrow protection, and reliable local support to households and businesses in Takoradi.',
  });

  const navigate = useNavigate();
  const { setShowProviderApply } = useMarketplace();

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            About HANDY GRID
          </p>
          <h1 className="font-display h1 fw-bold text-white hg-max-w-lg mb-0">
            Raising Trust & Reliability Across Sekondi-Takoradi
          </h1>
        </div>
      </section>
      <TrustAndProviderSections
        onOpenProviderApply={() => setShowProviderApply(true)}
      />
      <TestimonialsAndCtaSection
        onFindService={() => navigate('/services')}
        onJoinProvider={() => setShowProviderApply(true)}
        onOpenContact={() => navigate('/contact')}
      />
    </>
  );
}
