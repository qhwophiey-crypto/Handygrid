/**
 * Owner: Member 3 (Customer UI)
 * Purpose: 404 Not Found page matching the preferred handy-grid layout and style.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';

export default function NotFoundPage() {
  usePageMeta({
    title: 'Page Not Found — HANDY GRID',
    description: 'The requested page could not be found on HANDY GRID.',
  });

  const navigate = useNavigate();

  return (
    <section className="section-blue-tint py-5 text-center px-3 hg-min-h-70 d-flex align-items-center">
      <div className="mx-auto bg-white border border-hg-blue rounded-4 p-5 shadow-sm hg-max-w-md">
        <p className="small fw-semibold text-hg-blue mb-1">404 Error</p>
        <h1 className="font-display h4 fw-bold text-hg-navy mb-2">
          Page Not Found
        </h1>
        <p className="small text-secondary mb-4">
          We couldn’t find that page. Return to the home page or browse verified professionals across Takoradi & environs.
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn hg-btn-primary px-4 py-2"
          >
            Back to Home
          </button>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="btn hg-btn-outline px-4 py-2"
          >
            Browse Services
          </button>
        </div>
      </div>
    </section>
  );
}
