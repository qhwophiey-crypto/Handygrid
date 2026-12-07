/**
 * Owner: Member 3 & Member 6
 * Purpose: Create Account route (/create-account) styled with the preferred handy-grid design.
 */
import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';
import { DEFAULT_LOCALITY, GHANA_LOCALITIES } from '../../data/marketplaceData.js';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function RegisterPage() {
  usePageMeta({
    title: 'Get Started — HANDY GRID',
    description: 'Create an account to book services or offer services on HANDY GRID.',
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signInOrRegister } = useMarketplace();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(
    searchParams.get('intent') === 'provider' ? 'provider' : 'customer'
  );
  const [locality, setLocality] = useState('Windy Ridge, Takoradi');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    signInOrRegister({ fullName, email, role, locality });
    navigate('/dashboard');
  };

  return (
    <section className="section-blue-tint py-5 px-3 hg-min-h-70 d-flex align-items-center">
      <div className="mx-auto bg-white border border-hg-blue rounded-4 p-4 p-sm-5 shadow-sm hg-max-w-sm w-100">
        <p className="small fw-semibold text-hg-blue mb-1">Get Started</p>
        <h1 className="font-display h4 fw-bold text-hg-navy mb-2">
          Create Your Account
        </h1>
        <p className="small text-secondary mb-4">
          Join HANDY GRID to book verified Takoradi specialists or offer your trade.
        </p>

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="reg-fullname" className="form-label small fw-medium">
              Full Name
            </label>
            <input
              id="reg-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Kofi Boateng"
              className="form-control"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="form-label small fw-medium">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="form-control"
            />
          </div>

          <div>
            <span className="form-label small fw-medium d-block">I want to</span>
            <div className="row g-2">
              <div className="col-6">
                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`btn w-100 py-2 small fw-medium ${
                    role === 'customer'
                      ? 'border-primary bg-hg-soft text-hg-navy'
                      : 'hg-btn-outline'
                  }`}
                >
                  Book Services
                </button>
              </div>
              <div className="col-6">
                <button
                  type="button"
                  onClick={() => setRole('provider')}
                  className={`btn w-100 py-2 small fw-medium ${
                    role === 'provider'
                      ? 'border-primary bg-hg-soft text-hg-navy'
                      : 'hg-btn-outline'
                  }`}
                >
                  Offer Services
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="reg-locality" className="form-label small fw-medium">
              Your Takoradi Locality
            </label>
            <select
              id="reg-locality"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="form-select"
            >
              {GHANA_LOCALITIES.filter((l) => l !== DEFAULT_LOCALITY).map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="alert alert-danger py-2 small mb-0" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn hg-btn-primary w-100 py-2">
            Create Account
          </button>
        </form>

        <p className="small text-secondary text-center mt-4 mb-0">
          Already have an account?{' '}
          <Link to="/sign-in" className="fw-semibold text-hg-blue text-decoration-none">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
