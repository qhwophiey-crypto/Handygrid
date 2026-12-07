/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Root router wiring for the unified HANDY GRID frontend.
 * Automatically uses HashRouter when opened directly as a local HTML file (file://
 * or static .html preview) so teammates can double-click and browse every route
 * without installing Node.js or running a dev server, while using BrowserRouter
 * when served from the Vite dev/preview server.
 */
import React from 'react';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import CustomerLayout from './layouts/CustomerLayout.jsx';
import ProviderLayout from './layouts/ProviderLayout.jsx';
import AvailabilityCalendarPage from './pages/provider/AvailabilityCalendarPage.jsx';
import HomeDiscoveryPage from './pages/customer/HomeDiscoveryPage.jsx';
import BrowseServicesPage from './pages/customer/BrowseServicesPage.jsx';
import ServiceCategoryPage from './pages/customer/ServiceCategoryPage.jsx';
import ServiceDetailPage from './pages/customer/ServiceDetailPage.jsx';
import HowItWorksPage from './pages/customer/HowItWorksPage.jsx';
import ForProvidersPage from './pages/customer/ForProvidersPage.jsx';
import AboutPage from './pages/customer/AboutPage.jsx';
import ContactPage from './pages/customer/ContactPage.jsx';
import CustomerBookingsPage from './pages/customer/CustomerBookingsPage.jsx';
import NotFoundPage from './pages/customer/NotFoundPage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';

const isDirectFileMode =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' || window.location.pathname.endsWith('.html'));

const Router = isDirectFileMode ? HashRouter : BrowserRouter;

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route element={<CustomerLayout />}>
            <Route index element={<HomeDiscoveryPage />} />
            <Route path="home" element={<HomeDiscoveryPage />} />
            <Route path="services" element={<BrowseServicesPage />} />
            <Route path="services/:categorySlug" element={<ServiceCategoryPage />} />
            <Route path="services/:categorySlug/:listingSlug" element={<ServiceDetailPage />} />
            <Route path="how-it-works" element={<HowItWorksPage />} />
            <Route path="for-providers" element={<ForProvidersPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="dashboard" element={<CustomerBookingsPage />} />
            <Route path="bookings" element={<CustomerBookingsPage />} />
            <Route path="sign-in" element={<LoginPage />} />
            <Route path="create-account" element={<RegisterPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
            <Route element={<ProviderLayout />}>
              <Route
                path="provider/availability"
                element={<AvailabilityCalendarPage />}
              />
           </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}
