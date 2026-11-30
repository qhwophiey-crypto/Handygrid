import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'handygrid.theme'
export const THEME_PREFERENCES = /** @type {const} */ (['system', 'light', 'dark'])

/**
 * Resolve a preference to a concrete theme, following the OS when 'system'.
 * @param {import('../app/config').ThemePreference} preference
 * @returns {import('../app/config').ResolvedTheme}
 */
function resolve(preference) {
  if (preference !== 'system') return preference
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  return mq.matches ? 'dark' : 'light'
}

/**
 * Theme control (ADR-007): system/light/dark preference, persisted as a plain
 * UI preference (never a token), applied via a single data-bs-theme
 * attribute. Kept in sync with the pre-paint script in index.html.
 *
 * @returns {{
 *   theme: import('../app/config').ResolvedTheme,
 *   preference: import('../app/config').ThemePreference,
 *   setPreference: (p: import('../app/config').ThemePreference) => void,
 * }}
 */
export function useTheme() {
  const [preference, setPreferenceState] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      return THEME_PREFERENCES.includes(stored) ? stored : 'system'
    } catch {
      return 'system'
    }
  })
  const [theme, setTheme] = useState(() => resolve(preference))

  // Apply on preference change
  useEffect(() => {
    const resolved = resolve(preference)
    setTheme(resolved)
    document.documentElement.dataset.bsTheme = resolved
  }, [preference])

  // Follow the OS while in 'system' mode
  useEffect(() => {
    if (preference !== 'system') return undefined
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    function onChange() {
      const resolved = mq.matches ? 'dark' : 'light'
      setTheme(resolved)
      document.documentElement.dataset.bsTheme = resolved
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [preference])

  const setPreference = useCallback((next) => {
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* storage unavailable: preference just won't persist */
    }
    setPreferenceState(next)
  }, [])

  return { theme, preference, setPreference }
}
