/**
 * Owner: Member 2 (Design System)
 * Purpose: Sticky top navigation bar using the preferred handy-grid navy canvas style.
 */
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, UserCheck, X } from './LucideIcons.jsx';
import { BrandMark } from './Logo.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const NAV_LINKS = [
  { label: 'Home', to: '/', match: (p) => p === '/' },
  { label: 'Browse Services', to: '/services', match: (p) => p.startsWith('/services') },
  { label: 'How It Works', to: '/how-it-works', match: (p) => p === '/how-it-works' },
  { label: 'About Us', to: '/about', match: (p) => p === '/about' },
  { label: 'For Providers', to: '/for-providers', match: (p) => p === '/for-providers' },
  { label: 'Contact', to: '/contact', match: (p) => p === '/contact' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, signOutUser, setAuthModalMode } = useMarketplace();
  const { theme, toggleTheme } = useTheme();

  const firstName = currentUser?.displayName?.split(' ')[0] || 'Account';
  const isDashboard = location.pathname === '/dashboard';

  const handleNavigate = (to) => {
    navigate(to);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky-top nav-blue-canvas">
      <nav className="navbar navbar-expand-lg py-2" aria-label="Primary navigation">
        <div className="container-xl px-3 px-lg-4">
          <BrandMark inverted onClick={() => setMobileOpen(false)} />

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="navbar-toggler border-0 text-white p-2 shadow-none"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div className={`collapse navbar-collapse ${mobileOpen ? 'show mt-3 pb-3' : ''}`}>
            <ul className="navbar-nav mx-auto mb-3 mb-lg-0 gap-1">
              {NAV_LINKS.map((link) => {
                const isActive = link.match(location.pathname);
                return (
                  <li key={link.to} className="nav-item">
                    <button
                      type="button"
                      onClick={() => handleNavigate(link.to)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`hg-nav-btn w-100 text-start text-lg-center ${isActive ? 'active' : ''}`}
                    >
                      {link.label}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="btn btn-sm border border-white border-opacity-25 text-white px-3 py-2 rounded-3 text-nowrap"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleNavigate('/dashboard')}
                    className={`btn btn-sm d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold rounded-3 text-nowrap ${
                      isDashboard ? 'btn-light text-hg-navy' : 'hg-btn-primary'
                    }`}
                  >
                    <UserCheck size={16} aria-hidden="true" />
                    <span>{firstName} Â· Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      signOutUser();
                      setMobileOpen(false);
                      if (isDashboard) {
                        navigate('/');
                      }
                    }}
                    className="btn btn-sm text-hg-ice border border-white border-opacity-25 px-3 py-2 rounded-3 text-nowrap"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('login');
                      setMobileOpen(false);
                    }}
                    className="btn btn-sm text-white fw-medium px-3 py-2 text-nowrap"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('signup');
                      setMobileOpen(false);
                    }}
                    className="btn btn-sm hg-btn-primary px-4 py-2 text-nowrap"
                  >
                    Sign up
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}

