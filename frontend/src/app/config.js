// App config from environment. VITE_ vars are inlined at build time and are
// public by definition — only public values here, never secrets.
const env = import.meta.env

export const config = {
  // Base URL of the API (blueprint 3.4). Dev proxy: see vite.config.js.
  apiBaseUrl: env.VITE_API_BASE_URL || '/api/v1',
  // Real backend is the default in development. Enable MSW only explicitly
  // with VITE_USE_MOCKS=true; production builds never include the worker.
  useMocks: !!env.DEV && env.VITE_USE_MOCKS === 'true',
  requestTimeoutMs: 15000,
}

/** @typedef {'light'|'dark'} ResolvedTheme */
/** @typedef {'system'|'light'|'dark'} ThemePreference */
