/**
 * Owner: Member 2 (Design System)
 * Purpose: Browser-synced theme provider.
 * Automatically switches between the White ('light') theme and the Dark Blue ('dark')
 * theme based on the user's browser/OS `prefers-color-scheme` setting in real time,
 * while also allowing the user to toggle or re-sync from the navigation bar.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  mode: 'system',
  toggleTheme: () => { },
  resetToSystem: () => { },
});

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  // `override` is null by default so the site follows the browser theme automatically.
  const [override, setOverride] = useState(null);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (event) => {
      const nextSystem = event.matches ? 'dark' : 'light';
      setSystemTheme(nextSystem);
      // Whenever the user changes their browser/OS theme, follow it automatically.
      setOverride(null);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const theme = override || systemTheme;
  const isDark = theme === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-bs-theme', theme);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isDark ? '#071733' : '#0b3d91');
    }
  }, [theme, isDark]);

  const toggleTheme = () => {
    setOverride((current) => {
      const active = current || systemTheme;
      return active === 'dark' ? 'light' : 'dark';
    });
  };

  const resetToSystem = () => setOverride(null);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark,
        mode: override ? 'manual' : 'system',
        toggleTheme,
        resetToSystem,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
