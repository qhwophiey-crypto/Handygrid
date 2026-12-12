/**
 * Owner: Member 3 (Customer UI) & Member 2 (Design System)
 * Purpose: How It Works page (/how-it-works) matching the preferred handy-grid layout and style.
 */
import React from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import HowItWorksSection from '../../components/marketplace/HowItWorksSection.jsx';

export default function HowItWorksPage() {
  usePageMeta({
    title: 'How HANDY GRID Works in Takoradi',
    description:
      'Learn how to find verified local professionals, compare profiles, and book securely with Mobile Money escrow on HANDY GRID.',
  });

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            Booking & Escrow Guide
          </p>
          <h1 className="font-display h1 fw-bold text-white mb-0">
            How HANDY GRID Works in Takoradi
          </h1>
        </div>
      </section>
      <HowItWorksSection standalone />
    </>
  );
}
