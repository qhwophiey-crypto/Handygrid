/**
 * Owner: Member 1 & Member 2
 * Purpose: Shared Axios HTTP client configured with the base API URL and the
 *          JWT interceptor. This is the single integration point between the
 *          React app and the Spring Boot backend.
 *
 * Integration wiring (ABK-00/HandyGrid monorepo):
 * - Base URL comes from VITE_API_BASE_URL (see frontend/.env.example) and
 *   defaults to http://localhost:8080, the Spring Boot server port.
 * - The JWT access token is stored under HANDYGRID_ACCESS_TOKEN and attached
 *   as a Bearer token to every outgoing request.
 * - On any 401 the stored tokens are cleared and a `handygrid:unauthorized`
 *   event is dispatched on window, so AuthContext can sign the user out and
 *   route back to /sign-in.
 */
import axios from 'axios';

export const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080';

export const WS_URL =
  import.meta.env?.VITE_WS_URL || 'ws://localhost:8080/ws';

const ACCESS_TOKEN_KEY = 'handygrid_access_token';
const REFRESH_TOKEN_KEY = 'handygrid_refresh_token';

function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore storage errors (private mode, quota) */
  }
}

function safeRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Token store for the JWT access/refresh pair returned by /api/auth/login.
 * authService.js (service layer) uses these helpers on login/refresh/logout.
 */
export const tokens = {
  getAccessToken: () => safeGet(ACCESS_TOKEN_KEY),
  getRefreshToken: () => safeGet(REFRESH_TOKEN_KEY),
  set: ({ accessToken, refreshToken }) => {
    if (accessToken) safeSet(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) safeSet(REFRESH_TOKEN_KEY, refreshToken);
  },
  clear: () => {
    safeRemove(ACCESS_TOKEN_KEY);
    safeRemove(REFRESH_TOKEN_KEY);
  },
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

// Attach the JWT to every request that is not already authenticated.
apiClient.interceptors.request.use((config) => {
  const token = tokens.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Centralised 401 handling so expired sessions sign the user out everywhere.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      tokens.clear();
      window.dispatchEvent(new CustomEvent('handygrid:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default apiClient;
