/**
 * Owner: Member 3 & Member 6
 * Purpose: Sign In route (/sign-in) styled with the preferred handy-grid design.
 */
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  usePageMeta({
    title: 'Sign In — HANDY GRID',
    description: 'Sign in to manage bookings and Takoradi service requests on HANDY GRID.',
  });

  const navigate = useNavigate();
  const { signInOrRegister } = useMarketplace();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    signInOrRegister({ email });
    navigate('/dashboard');
  };

  return (
    <section className="section-blue-tint py-5 px-3 hg-min-h-70 d-flex align-items-center">
      <div className="mx-auto bg-white border border-hg-blue rounded-4 p-4 p-sm-5 shadow-sm hg-max-w-sm w-100">
        <p className="small fw-semibold text-hg-blue mb-1">Account Access</p>
        <h1 className="font-display h4 fw-bold text-hg-navy mb-2">
          Sign In to HANDY GRID
        </h1>
        <p className="small text-secondary mb-4">
          Sign in to track your Takoradi service bookings and provider applications.
        </p>

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="login-email" className="form-label small fw-medium">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="form-control"
            />
          </div>

          {error && (
            <div className="alert alert-danger py-2 small mb-0" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn hg-btn-primary w-100 py-2">
            Sign In
          </button>
        </form>

        <p className="small text-secondary text-center mt-4 mb-0">
          New to HANDY GRID?{' '}
          <Link to="/create-account" className="fw-semibold text-hg-blue text-decoration-none">
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}
