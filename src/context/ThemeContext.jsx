/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Browser-synced theme provider (merged APIs, ADR-007).
 * Preference-based like hooks/useTheme: 'system' | 'light' | 'dark' persisted
 * under 'handygrid.theme' (the legacy 'hg-theme' key is mirrored for
 * components ported from the discovery branch). Exposes the team surface
 * ({ theme, isDark, mode, toggleTheme, resetToSystem }) and the ported
 * surface ({ theme, setTheme, toggleTheme }).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'handygrid.theme';
const LEGACY_KEY = 'hg-theme';
const PREFERENCES = ['system', 'light', 'dark'];

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  mode: 'system',
  preference: 'system',
  toggleTheme: () => {},
  setTheme: () => {},
  setPreference: () => {},
  resetToSystem: () => {},
});

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredPreference() {
  try {
    const stored =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY);
    return PREFERENCES.includes(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(getStoredPreference);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const theme = preference === 'system' ? systemTheme : preference;
  const isDark = theme === 'dark';

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-bs-theme', theme);
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isDark ? '#141a2a' : '#f2f5f9');
    }
  }, [theme, isDark]);

  const setPreference = useCallback((next) => {
    const value = PREFERENCES.includes(next) ? next : 'system';
    try {
      if (value === 'system') {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, value);
        window.localStorage.setItem(LEGACY_KEY, value);
      }
    } catch {
      /* storage unavailable: preference just won't persist */
    }
    setPreferenceState(value);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      isDark,
      mode: preference === 'system' ? 'system' : 'manual',
      preference,
      toggleTheme: () => setPreference(theme === 'dark' ? 'light' : 'dark'),
      setTheme: (next) => setPreference(next),
      setPreference,
      resetToSystem: () => setPreference('system'),
    }),
    [theme, isDark, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
