/**
 * @typedef {object} FieldError
 * @property {string} field Machine-readable field name (server contract).
 * @property {string} message Human-readable message, safe to show inline.
 *
 * @typedef {object} ApiError
 * @property {number} status HTTP status (0 = no response: network/cancelled).
 * @property {string} code Stable machine code ('NETWORK_ERROR', 'REQUEST_CANCELLED',
 *   server-provided `code`, or `HTTP_<status>`).
 * @property {string} message Human-readable message, safe to show the user.
 * @property {FieldError[]} fieldErrors Field-level validation errors, mapped
 *   inline by the feedback system.
 * @property {number} [retryAfterSeconds] Parsed `Retry-After` seconds on 429s
 *   (ui-spec §3: auth screens show a live countdown from it).
 * @property {string} [email] Account email attached to ACCOUNT_PENDING so
 *   the login screen can resume verification.
 */

/**
 * Normalise any axios failure into the frozen ApiError shape (ADR-006).
 * Assumes the backend error contract from docs/frontend/auth-api-needs.md
 * (RFC 9457 problem details + `errors[]`); Swagger overrides it later.
 *
 * @param {unknown} error An axios error (or anything thrown through the client).
 * @returns {ApiError}
 */
export function normaliseApiError(error) {
  // Cancellation is not a failure the user should see as an error.
  if (error && (error.code === 'ERR_CANCELED' || error.name === 'CanceledError')) {
    return freeze({
      status: 0,
      code: 'REQUEST_CANCELLED',
      message: 'That request was cancelled.',
      fieldErrors: [],
    })
  }

  const response = error?.response
  if (!response) {
    return freeze({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'We could not reach the server. Check your connection and try again.',
      fieldErrors: [],
    })
  }

  const status = response.status ?? 0
  const data = response.data ?? {}
  const fieldErrors = Array.isArray(data.errors)
    ? data.errors
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          field: String(item.field ?? ''),
          message: String(item.message ?? ''),
        }))
    : []
  const retryAfter = Number.parseInt(String(response.headers?.['retry-after'] ?? ''), 10)

  return freeze({
    status,
    code: String(data.code ?? `HTTP_${status}`),
    message: String(data.detail ?? data.title ?? messageForStatus(status)),
    fieldErrors,
    retryAfterSeconds: retryAfter > 0 ? retryAfter : undefined,
    email: typeof data.email === 'string' && data.email ? data.email : undefined,
  })
}

/**
 * Fallback messages by status — plain, friendly, specific (ui-spec copy rules):
 * errors name the problem and the recovery.
 * @param {number} status
 * @returns {string}
 */
function messageForStatus(status) {
  switch (true) {
    case status === 400:
      return 'That request could not be completed. Check the form and try again.'
    case status === 401:
      return 'Your session has expired. Please sign in again.'
    case status === 403:
      return 'You do not have permission to do that.'
    case status === 404:
      return 'We could not find what you were looking for.'
    case status === 429:
      return 'Too many attempts. Please wait a moment and try again.'
    case status >= 500:
      return 'The server had a problem. Please try again in a moment.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

/**
 * @param {ApiError} apiError
 * @returns {ApiError}
 */
function freeze(apiError) {
  return Object.freeze({
    ...apiError,
    fieldErrors: Object.freeze(apiError.fieldErrors.map(Object.freeze)),
  })
}
