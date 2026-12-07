/**
 * Owner: Member 2 (Design System)
 * Purpose: Shared site footer using the preferred handy-grid navy layout and style.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, MapPin, MessageSquare, Phone } from './LucideIcons.jsx';
import { BrandMark } from './Logo.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function Footer() {
  const navigate = useNavigate();
  const { setActiveCategory, setShowProviderApply } = useMarketplace();

  const onNavigate = (path) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSelectCategory = (cat) => {
    setActiveCategory(cat);
    navigate('/services');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="footer-navy pt-5 pb-4">
      <div className="container-xl px-3 px-lg-4">
        <div className="row g-4 pb-5 border-bottom border-white border-opacity-10">
          <div className="col-md-6 col-lg-4">
            <div className="d-inline-block mb-3">
              <BrandMark inverted onClick={() => onNavigate('/')} />
            </div>
            <p className="small text-hg-ice lh-base hg-max-w-sm mb-3">
              Connecting households and businesses across Takoradi, Sekondi, Tarkwa, and surrounding environs with verified local professionals and Mobile Money escrow protection.
            </p>
            <div className="d-flex align-items-center gap-2">
              {[
                { label: 'in', aria: 'HANDY GRID on LinkedIn' },
                { label: 'X', aria: 'HANDY GRID on X' },
                { label: 'IG', aria: 'HANDY GRID on Instagram' },
                { label: 'FB', aria: 'HANDY GRID on Facebook' },
              ].map((social) => (
                <button
                  key={social.label}
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  aria-label={social.aria}
                  className="hg-social-btn"
                >
                  {social.label}
                </button>
              ))}
            </div>
          </div>

          <div className="col-6 col-lg-2">
            <h3 className="font-display h6 fw-semibold text-white mb-3">
              Quick Links
            </h3>
            <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  Browse Services
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/how-it-works')}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/for-providers')}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  For Providers
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setShowProviderApply(true)}
                  className="btn btn-link p-0 text-decoration-none text-hg-ice text-start"
                >
                  Apply as a Provider
                </button>
              </li>
            </ul>
          </div>

          <div className="col-6 col-lg-3">
            <h3 className="font-display h6 fw-semibold text-white mb-3">
              Service Categories
            </h3>
            <div className="row g-2 small">
              {[
                'Plumbing',
                'Electrical',
                'Cleaning',
                'Beauty & Grooming',
                'Tutoring',
                'Automotive',
                'Catering',
                'Home Repairs',
              ].map((cat) => (
                <div key={cat} className="col-6">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat)}
                    className="btn btn-link p-0 text-decoration-none text-hg-ice text-start small"
                  >
                    {cat}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="col-md-6 col-lg-3">
            <h3 className="font-display h6 fw-semibold text-white mb-3">
              Contact Us
            </h3>
            <ul className="list-unstyled d-flex flex-column gap-2 small text-hg-ice mb-3">
              <li className="d-flex align-items-start gap-2">
                <MapPin size={15} className="text-hg-blue-light flex-shrink-0 mt-1" aria-hidden="true" />
                <span>Harbour View Business District, Beach Road, Takoradi, Ghana</span>
              </li>
              <li className="d-flex align-items-center gap-2">
                <Phone size={15} className="text-hg-blue-light flex-shrink-0" aria-hidden="true" />
                <a href="tel:+233312028810" className="text-decoration-none text-hg-ice tabular-nums">
                  +233 31 202 8810
                </a>
              </li>
              <li className="d-flex align-items-center gap-2">
                <Mail size={15} className="text-hg-blue-light flex-shrink-0" aria-hidden="true" />
                <a href="mailto:hello@handygrid.gh" className="text-decoration-none text-hg-ice">
                  hello@handygrid.gh
                </a>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="btn btn-sm hg-btn-primary d-inline-flex align-items-center gap-2 px-3 py-2"
            >
              <MessageSquare size={14} aria-hidden="true" />
              <span>Contact Takoradi Desk</span>
            </button>
          </div>
        </div>

        <div className="pt-4 d-flex flex-column flex-sm-row align-items-center justify-content-between gap-2 small text-secondary">
          <p className="mb-0 text-hg-ice">© 2026 HANDY GRID Ghana Ltd. All rights reserved.</p>
          <div className="d-flex align-items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/about')}
              className="btn btn-link p-0 small text-decoration-none text-hg-ice"
            >
              Trust & Safety
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="btn btn-link p-0 small text-decoration-none text-hg-ice"
            >
              Support
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
