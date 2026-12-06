/**
 * Owner: Member 6 (Auth) & Member 2 (Frontend Integration)
 * Purpose: Central context managing authenticated user state, marketplace search/filter state,
 * and shared modal triggers across all routes.
 */
import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  DEFAULT_LOCALITY,
  FEATURED_PROVIDERS,
} from '../data/marketplaceData.js';

const USER_STORAGE_KEY = 'handygrid_active_user_v1';

function loadSavedUser() {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUserState] = useState(loadSavedUser);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState(DEFAULT_LOCALITY);
  const [activeCategory, setActiveCategory] = useState('All');

  const [authModalMode, setAuthModalMode] = useState(null);
  const [profileProvider, setProfileProvider] = useState(null);
  const [bookingProvider, setBookingProvider] = useState(null);
  const [showProviderApply, setShowProviderApply] = useState(false);

  const setCurrentUser = (user) => {
    setCurrentUserState(user);
    try {
      if (user) {
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const signInOrRegister = ({ fullName, email, role = 'customer', locality = 'Windy Ridge, Takoradi' }) => {
    const cleanEmail = (email || 'member@handygrid.gh').trim();
    const displayName =
      (fullName && fullName.trim()) ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase());

    const userObj = {
      uid: `usr_${cleanEmail.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      displayName,
      fullName: displayName,
      email: cleanEmail,
      role: cleanEmail.toLowerCase().includes('admin') ? 'admin' : role,
      locality,
    };
    setCurrentUser(userObj);
    return userObj;
  };

  const signOutUser = () => {
    setCurrentUser(null);
  };

  const filteredProviders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return FEATURED_PROVIDERS.filter((provider) => {
      const matchesCategory =
        activeCategory === 'All' ||
        provider.category.toLowerCase() === activeCategory.toLowerCase();

      const matchesLocation =
        selectedLocation === DEFAULT_LOCALITY ||
        provider.locality.toLowerCase().includes(selectedLocation.split(',')[0].toLowerCase());

      const matchesQuery =
        query === '' ||
        provider.name.toLowerCase().includes(query) ||
        provider.category.toLowerCase().includes(query) ||
        provider.description.toLowerCase().includes(query) ||
        provider.locality.toLowerCase().includes(query) ||
        provider.servicesMenu.some((s) => s.service.toLowerCase().includes(query));

      return matchesCategory && matchesLocation && matchesQuery;
    });
  }, [activeCategory, searchQuery, selectedLocation]);

  const handleResetFilters = () => {
    setActiveCategory('All');
    setSearchQuery('');
    setSelectedLocation(DEFAULT_LOCALITY);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        signInOrRegister,
        signOutUser,
        searchQuery,
        setSearchQuery,
        selectedLocation,
        setSelectedLocation,
        activeCategory,
        setActiveCategory,
        filteredProviders,
        handleResetFilters,
        authModalMode,
        setAuthModalMode,
        profileProvider,
        setProfileProvider,
        bookingProvider,
        setBookingProvider,
        showProviderApply,
        setShowProviderApply,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useMarketplace() {
  return useContext(AuthContext);
}
