// App config from environment. VITE_ vars are inlined at build time and are
// public by definition — only public values here, never secrets.
const env = import.meta.env

export const config = {
  // Base URL of the API (blueprint 3.4). Dev proxy: see vite.config.js.
  apiBaseUrl: env.VITE_API_BASE_URL || '/api/v1',
  // Mocks are on in DEV unless explicitly disabled, and never in a production
  // build (ADR-005). Flip VITE_USE_MOCKS=false when the local backend lands.
  useMocks: !!env.DEV && env.VITE_USE_MOCKS !== 'false',
  requestTimeoutMs: 15000,
}

/** @typedef {'light'|'dark'} ResolvedTheme */
/** @typedef {'system'|'light'|'dark'} ThemePreference */
