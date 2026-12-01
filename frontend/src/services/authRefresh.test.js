import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { authService } from './authService'
import { setupAuthRefresh } from './authRefresh'
import { apiClient } from './apiClient'
import { clearToken, getToken, setToken } from '../features/auth/tokenStore'

// Seam: the single-flight refresh interceptor (ADR-011 / grill Q15) against
// the MSW node server — the real network layer, not stubbed functions.

const DEMO_USER = {
  publicId: 'usr_mock_demo',
  email: 'demo@handygrid.test',
  phone: '+233241234567',
  firstName: 'Kofi',
  lastName: 'Mensah',
  profileImageUrl: null,
  accountStatus: 'ACTIVE',
  emailVerifiedAt: '2026-11-01T09:00:00Z',
  phoneVerifiedAt: null,
  roles: ['CUSTOMER'],
  permissions: [],
}

/** Counted refresh override; each refresh returns a distinct token. */
function countRefreshes() {
  let refreshCalls = 0
  server.use(
    http.post('/api/v1/auth/refresh', () => {
      refreshCalls += 1
      return HttpResponse.json({
        accessToken: `refresh-token-${refreshCalls}`,
        expiresIn: 900,
      })
    }),
  )
  return () => refreshCalls
}

/** /users/me that rejects the stale token and accepts anything else. */
function meThatRejectsStaleToken() {
  const seen = []
  server.use(
    http.get('/api/v1/users/me', ({ request }) => {
      const authorization = request.headers.get('authorization')
      seen.push(authorization)
      if (authorization === 'Bearer stale-token') {
        return HttpResponse.json({ code: 'TOKEN_EXPIRED' }, { status: 401 })
      }
      return HttpResponse.json(DEMO_USER)
    }),
  )
  return seen
}

let onSessionExpired

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  clearToken()
  onSessionExpired = vi.fn()
  setupAuthRefresh({ onSessionExpired })
})

afterEach(() => {
  clearToken()
  server.resetHandlers()
})
afterAll(() => server.close())

describe('setupAuthRefresh', () => {
  it('attaches the in-memory access token as a Bearer header', async () => {
    setToken('mock-access-token-1')
    const seen = []
    server.use(
      http.get('/api/v1/users/me', ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return HttpResponse.json(DEMO_USER)
      }),
    )

    await apiClient.get('/users/me')

    expect(seen).toEqual(['Bearer mock-access-token-1'])
  })

  it('refreshes once and retries the original request with the new token', async () => {
    setToken('stale-token')
    const getRefreshCalls = countRefreshes()
    const seen = meThatRejectsStaleToken()

    const user = await apiClient.get('/users/me').then((response) => response.data)

    expect(user.email).toBe('demo@handygrid.test')
    expect(getRefreshCalls()).toBe(1)
    // The retried request carried the fresh token, not the stale one.
    expect(seen).toEqual(['Bearer stale-token', 'Bearer refresh-token-1'])
    expect(getToken()).toBe('refresh-token-1')
  })

  it('deduplicates concurrent 401s into a single refresh', async () => {
    setToken('stale-token')
    const getRefreshCalls = countRefreshes()
    meThatRejectsStaleToken()

    // Two parallel requests with the same stale token.
    const [first, second] = await Promise.all([
      apiClient.get('/users/me').then((response) => response.data),
      apiClient.get('/users/me').then((response) => response.data),
    ])

    expect(first.email).toBe('demo@handygrid.test')
    expect(second.email).toBe('demo@handygrid.test')
    expect(getRefreshCalls()).toBe(1)
  })

  it('ends the session when the refresh itself fails', async () => {
    setToken('stale-token')
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    )
    meThatRejectsStaleToken()

    try {
      await apiClient.get('/users/me')
      expect.unreachable('the request should have rejected')
    } catch (error) {
      expect(error.status).toBe(401)
      expect(error.message).toBe('Your session has expired. Please sign in again.')
    }
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(getToken()).toBeNull()
  })

  it('retries exactly once — a second 401 never loops', async () => {
    setToken('stale-token')
    const getRefreshCalls = countRefreshes()
    // /users/me rejects EVERY token, including fresh ones.
    server.use(
      http.get('/api/v1/users/me', () =>
        HttpResponse.json({ code: 'TOKEN_EXPIRED' }, { status: 401 }),
      ),
    )

    try {
      await apiClient.get('/users/me')
      expect.unreachable('the request should have rejected')
    } catch (error) {
      expect(error.status).toBe(401)
    }
    expect(getRefreshCalls()).toBe(1)
  })

  it('does not refresh on a failed login attempt (skipRefresh)', async () => {
    const getRefreshCalls = countRefreshes()

    try {
      await authService.login('demo@handygrid.test', 'wrong-password')
      expect.unreachable('the login should have rejected')
    } catch (error) {
      expect(error.status).toBe(401)
      expect(error.code).toBe('INVALID_CREDENTIALS')
    }
    expect(getRefreshCalls()).toBe(0)
    expect(onSessionExpired).not.toHaveBeenCalled()
  })
})
