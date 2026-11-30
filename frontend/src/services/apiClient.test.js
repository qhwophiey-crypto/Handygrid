import { afterEach, beforeAll, afterAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { apiClient, apiGet } from './apiClient'

// Seam: the apiClient instance against the MSW node server — the full chain
// (instance -> interceptors -> normaliser) with real network-level mocking.

beforeAll(() =>
  server.listen({ onUnhandledRequest: 'error' }),
)
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('apiClient', () => {
  it('GETs through the mocked endpoint', async () => {
    const data = await apiGet('/health')

    expect(data).toEqual({ status: 'ok', service: 'handygrid-mock' })
  })

  it('rejects with a normalised ApiError on a 422 with field errors', async () => {
    server.use(
      http.post('/api/v1/auth/register', () =>
        HttpResponse.json(
          {
            title: 'Validation failed',
            detail: 'Please fix the highlighted fields.',
            code: 'VALIDATION_FAILED',
            errors: [{ field: 'email', message: 'That email already has an account.' }],
          },
          { status: 422 },
        ),
      ),
    )

    const expected = {
      status: 422,
      code: 'VALIDATION_FAILED',
      message: 'Please fix the highlighted fields.',
      fieldErrors: [
        { field: 'email', message: 'That email already has an account.' },
      ],
    }

    try {
      await apiClient.post('/auth/register', { email: 'kofi@example.com' })
      expect.unreachable('the request should have rejected')
    } catch (error) {
      expect(error).toEqual(expected)
    }
  })

  it('rejects with NETWORK_ERROR when the request cannot reach the server', async () => {
    server.use(http.get('/api/v1/health', () => HttpResponse.error()))

    try {
      await apiGet('/health')
      expect.unreachable('the request should have rejected')
    } catch (error) {
      expect(error.status).toBe(0)
      expect(error.code).toBe('NETWORK_ERROR')
    }
  })

  it('rejects with REQUEST_CANCELLED when the caller aborts', async () => {
    const controller = new AbortController()

    try {
      const request = apiGet('/health', { signal: controller.signal })
      controller.abort()
      await request
      expect.unreachable('the request should have rejected')
    } catch (error) {
      expect(error.code).toBe('REQUEST_CANCELLED')
    }
  })
})
