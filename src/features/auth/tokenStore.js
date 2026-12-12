/**
 * In-memory access-token store (ADR-011). The access token lives in this
 * module ONLY — never localStorage, sessionStorage, or a URL. The refresh
 * token is an httpOnly cookie owned by the server; the client never sees it.
 *
 * Tracks issuedAt so the hybrid refresh (grill Q15) can refresh at boot and
 * when a focused tab holds a token older than half its lifetime.
 */

/** Assumed access-token lifetime (15 min, grill Q3); Swagger may override. */
export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000

let currentToken = null
let issuedAt = 0

/**
 * @param {string} token
 * @param {{ issuedAt?: number }} [options] Override for tests / clock skew.
 */
export function setToken(token, options = {}) {
  currentToken = token
  issuedAt = options.issuedAt ?? Date.now()
}

/** @returns {string | null} */
export function getToken() {
  return currentToken
}

export function clearToken() {
  currentToken = null
  issuedAt = 0
}

/** @returns {number} Milliseconds since the token was issued. */
export function tokenAgeMs() {
  return currentToken ? Date.now() - issuedAt : Infinity
}

/** True when the token is older than half its lifetime (stale enough to refresh on focus). */
export function isTokenStale() {
  return tokenAgeMs() > ACCESS_TOKEN_TTL_MS / 2
}
