import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@testing-library/react'
import { server } from '../services/mocks/server'
import { setMockSession } from '../services/mocks/handlers'
import { FakeBroadcastChannel, resetFakeChannels } from '../services/mocks/fakeBroadcastChannel'
import { AuthProvider, useAuth } from './AuthContext'
import { ACCESS_TOKEN_TTL_MS, clearToken, getToken, setToken } from '../features/auth/tokenStore'

// Seam: the auth context's public contract — boot restore (no flash: status
// starts 'restoring'), login/logout, refresh-on-focus when stale, and the
// cross-tab logout channel (grill Q31). The user identity comes from the
// shared MSW /users/me handler (demo user).

function renderAuth() {
  return renderHook(() => useAuth(), { wrapper: AuthProvider })
}

beforeAll(() => {
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)
  server.listen({ onUnhandledRequest: 'error' })
})
beforeEach(() => {
  resetFakeChannels()
  clearToken()
  setMockSession(false)
})

afterEach(() => {
  clearToken()
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => {
  vi.unstubAllGlobals()
  server.close()
})

describe('AuthProvider boot restore', () => {
  it('starts in restoring, then authenticates via refresh + GET /users/me', async () => {
    setMockSession(true)
    const { result } = renderAuth()

    // No flash: the very first status is 'restoring'.
    expect(result.current.status).toBe('restoring')

    await waitFor(() => expect(result.current.status).toBe('authenticated'))
    expect(result.current.user.email).toBe('demo@handygrid.test')
    expect(getToken()).toMatch(/^mock-access-token-/)
  })

  it('ends unauthenticated when the refresh cookie is gone', async () => {
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    )

    const { result } = renderAuth()

    await waitFor(() => expect(result.current.status).toBe('unauthenticated'))
    expect(result.current.user).toBeNull()
    expect(getToken()).toBeNull()
  })
})

describe('AuthProvider login and logout', () => {
  it('authenticates on a successful login and stores the token in memory', async () => {
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    )
    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'))

    await act(() => result.current.login('demo@handygrid.test', 'Password123!'))

    expect(result.current.status).toBe('authenticated')
    expect(result.current.user.firstName).toBe('Kofi')
    expect(getToken()).toMatch(/^mock-access-token-/)
    // No token ever lands in storage. (The mock session marker is a dev-only
    // flag that models the refresh cookie — it is not a token.)
    expect(Object.keys(localStorage).some((key) => /token/i.test(key))).toBe(false)
  })

  it('surfaces the normalised INVALID_CREDENTIALS error and stays signed out', async () => {
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }),
      ),
    )
    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'))

    await expect(
      act(() => result.current.login('demo@handygrid.test', 'wrong-password')),
    ).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })

    expect(result.current.status).toBe('unauthenticated')
    expect(getToken()).toBeNull()
  })

  it('signs out fully even when the logout call fails', async () => {
    setMockSession(true)
    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('authenticated'))

    server.use(
      http.post('/api/v1/auth/logout', () =>
        HttpResponse.json({ title: 'Boom' }, { status: 500 }),
      ),
    )
    await act(() => result.current.logout())

    expect(result.current.status).toBe('unauthenticated')
    expect(result.current.user).toBeNull()
    expect(getToken()).toBeNull()
  })
})

describe('AuthProvider refresh-on-focus (hybrid refresh, grill Q15)', () => {
  it('refreshes when a focused tab holds a stale token', async () => {
    setMockSession(true)
    let refreshCalls = 0
    server.use(
      http.post('/api/v1/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({
          accessToken: `focus-refresh-token-${refreshCalls}`,
          expiresIn: 900,
        })
      }),
    )

    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('authenticated'))
    expect(refreshCalls).toBe(1) // boot restore

    // Make the token stale (older than half its 15-minute TTL), then focus.
    setToken('aging-token', {
      issuedAt: Date.now() - ACCESS_TOKEN_TTL_MS / 2 - 1000,
    })
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })

    await waitFor(() => expect(refreshCalls).toBe(2))
    await waitFor(() => expect(getToken()).toBe('focus-refresh-token-2'))
    expect(result.current.status).toBe('authenticated')
  })

  it('does not refresh on focus when the token is fresh', async () => {
    setMockSession(true)
    let refreshCalls = 0
    server.use(
      http.post('/api/v1/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({ accessToken: `t-${refreshCalls}`, expiresIn: 900 })
      }),
    )

    renderAuth()
    await waitFor(() => expect(refreshCalls).toBe(1))

    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })

    expect(refreshCalls).toBe(1)
  })
})

describe('AuthProvider cross-tab logout (grill Q31)', () => {
  it('ends the session when another tab signs out', async () => {
    setMockSession(true)
    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('authenticated'))

    // Another tab at this origin broadcasts its logout.
    act(() => {
      const otherTab = new BroadcastChannel('hg-auth')
      otherTab.postMessage({ type: 'LOGOUT', at: Date.now() })
      otherTab.close()
    })

    await waitFor(() => expect(result.current.status).toBe('unauthenticated'))
    expect(result.current.user).toBeNull()
    expect(getToken()).toBeNull()
  })

  it('announces its own logout to other tabs', async () => {
    setMockSession(true)
    const seen = []
    const peer = new BroadcastChannel('hg-auth')
    peer.onmessage = (event) => seen.push(event.data)

    const { result } = renderAuth()
    await waitFor(() => expect(result.current.status).toBe('authenticated'))

    await act(() => result.current.logout())

    expect(result.current.status).toBe('unauthenticated')
    await waitFor(() => expect(seen).toHaveLength(1))
    expect(seen[0].type).toBe('LOGOUT')
    peer.close()
  })
})
