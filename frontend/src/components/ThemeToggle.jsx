import { useTheme } from '../hooks/useTheme'

/**
 * Three-way theme toggle (system / light / dark, ADR-007). The cycle is
 * ordered system -> OPPOSITE of the OS preference -> OS preference -> system,
 * so EVERY click visibly changes the applied theme (the e2e run caught the
 * naive system->light->dark cycle being an invisible no-op on light-theme
 * machines). Icon + accessible name announce the CURRENT state; the action
 * changes to the next one.
 */
export default function ThemeToggle() {
  const { preference, setPreference } = useTheme()
  const osPrefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const cycle = ['system', osPrefersDark ? 'light' : 'dark', osPrefersDark ? 'dark' : 'light']
  const next = cycle[(cycle.indexOf(preference) + 1) % cycle.length]
  const label = `Colour theme: ${preference}. Change to ${next}.`

  return (
    <button
      type="button"
      className="btn btn-outline-secondary hg-theme-toggle"
      onClick={() => setPreference(next)}
      aria-label={label}
      title={`Theme: ${preference}`}
    >
      {preference === 'system' ? <AutoGlyph /> : preference === 'light' ? <SunGlyph /> : <MoonGlyph />}
    </button>
  )
}

function SunGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function MoonGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function AutoGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 3.5v17" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 3.5a8.5 8.5 0 0 1 0 17"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}
