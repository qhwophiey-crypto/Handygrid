/**
 * Owner: Member 2 (Design System) & Member 3
 * Purpose: Page shell layout for the public & customer marketplace portal.
 * Includes top navigation, scroll-to-top on route change, main content area, footer,
 * and shared interactive modals (AuthModal, ProviderProfileModal, BookingModal, ProviderApplicationModal).
 */
import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/common/Navbar.jsx';
import Footer from '../components/common/Footer.jsx';
import {
  AuthModal,
  BookingModal,
  ProviderApplicationModal,
  ProviderProfileModal,
} from '../components/marketplace/Modals.jsx';
import { useMarketplace } from '../context/AuthContext.jsx';

export default function CustomerLayout() {
  const { pathname, hash } = useLocation();
  const {
    currentUser,
    setCurrentUser,
    authModalMode,
    setAuthModalMode,
    profileProvider,
    setProfileProvider,
    bookingProvider,
    setBookingProvider,
    showProviderApply,
    setShowProviderApply,
  } = useMarketplace();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return (
    <div className="min-vh-100 d-flex flex-column bg-white text-body">
      <Navbar />
      <main id="main-content" className="flex-grow-1" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={(user) => {
            setCurrentUser(user);
            setAuthModalMode(null);
          }}
        />
      )}

      {profileProvider && (
        <ProviderProfileModal
          provider={profileProvider}
          currentUser={currentUser}
          onClose={() => setProfileProvider(null)}
          onBookNow={(provider) => {
            setProfileProvider(null);
            setBookingProvider(provider);
          }}
        />
      )}

      {bookingProvider && (
        <BookingModal
          provider={bookingProvider}
          currentUser={currentUser}
          onUserSignedIn={(user) => setCurrentUser(user)}
          onClose={() => setBookingProvider(null)}
        />
      )}

      {showProviderApply && (
        <ProviderApplicationModal
          currentUser={currentUser}
          onUserSignedIn={(user) => setCurrentUser(user)}
          onClose={() => setShowProviderApply(false)}
        />
      )}
    </div>
  );
}
