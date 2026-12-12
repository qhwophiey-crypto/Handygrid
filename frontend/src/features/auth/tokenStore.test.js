import { beforeEach, describe, expect, it } from 'vitest'
import {
  ACCESS_TOKEN_TTL_MS,
  clearToken,
  getToken,
  isTokenStale,
  setToken,
  tokenAgeMs,
} from './tokenStore'

// Seam: the in-memory token store — memory ONLY (grill Q3 / ADR-011), with
// age tracking for the hybrid refresh.

describe('tokenStore', () => {
  beforeEach(() => {
    clearToken()
  })

  it('keeps the token in memory only — never in web storage', () => {
    setToken('token-in-memory')

    expect(getToken()).toBe('token-in-memory')
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('clears', () => {
    setToken('temporary')
    clearToken()

    expect(getToken()).toBeNull()
  })

  it('tracks age from the issued time', () => {
    const eightMinutesAgo = Date.now() - 8 * 60 * 1000
    setToken('aging-token', { issuedAt: eightMinutesAgo })

    expect(tokenAgeMs()).toBeGreaterThanOrEqual(8 * 60 * 1000)
  })

  it('is stale past half the TTL (refresh-on-focus threshold)', () => {
    const fresh = Date.now()
    setToken('fresh', { issuedAt: fresh })
    expect(isTokenStale()).toBe(false)

    const olderThanHalf = Date.now() - ACCESS_TOKEN_TTL_MS / 2 - 1
    setToken('stale', { issuedAt: olderThanHalf })
    expect(isTokenStale()).toBe(true)
  })

  it('treats a missing token as infinitely stale', () => {
    expect(tokenAgeMs()).toBe(Infinity)
    expect(isTokenStale()).toBe(true)
  })
})
