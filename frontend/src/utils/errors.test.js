import { describe, expect, it } from 'vitest'
import { normaliseApiError } from './errors'

// Seam: the pure normaliser. Expected values are independent literals from the
// contract in docs/frontend/auth-api-needs.md — not recomputed by the same code
// under test.

/** Minimal axios-shaped error. */
function axiosError({ response }) {
  return { isAxiosError: true, response, config: {} }
}

describe('normaliseApiError', () => {
  it('maps a problem-details 422 with errors[] to field errors', () => {
    const error = axiosError({
      response: {
        status: 422,
        data: {
          type: 'https://handygrid.example/errors/validation',
          title: 'Validation failed',
          detail: 'Please fix the two fields and try again.',
          code: 'VALIDATION_FAILED',
          errors: [
            { field: 'email', message: 'That email is not valid.' },
            { field: 'password', message: 'Use at least 8 characters.' },
          ],
        },
      },
    })

    const result = normaliseApiError(error)

    expect(result.status).toBe(422)
    expect(result.code).toBe('VALIDATION_FAILED')
    expect(result.message).toBe('Please fix the two fields and try again.')
    expect(result.fieldErrors).toEqual([
      { field: 'email', message: 'That email is not valid.' },
      { field: 'password', message: 'Use at least 8 characters.' },
    ])
  })

  it('falls back to the status message when the body has no detail', () => {
    const result = normaliseApiError(axiosError({ response: { status: 401, data: {} } }))

    expect(result.status).toBe(401)
    expect(result.code).toBe('HTTP_401')
    expect(result.message).toBe('Your session has expired. Please sign in again.')
    expect(result.fieldErrors).toEqual([])
  })

  it('reports a network error when there is no response', () => {
    const result = normaliseApiError({ isAxiosError: true, config: {} })

    expect(result.status).toBe(0)
    expect(result.code).toBe('NETWORK_ERROR')
    expect(result.message).toContain('reach the server')
  })

  it('reports a cancellation instead of an error', () => {
    const result = normaliseApiError({ name: 'CanceledError', code: 'ERR_CANCELED' })

    expect(result.status).toBe(0)
    expect(result.code).toBe('REQUEST_CANCELLED')
  })

  it('returns a frozen shape', () => {
    const result = normaliseApiError(axiosError({ response: { status: 500, data: {} } }))

    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.fieldErrors)).toBe(true)
  })
})
