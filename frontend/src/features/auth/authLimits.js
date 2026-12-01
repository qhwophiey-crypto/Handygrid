import { useCallback, useEffect, useState } from 'react'

/**
 * Auth attempt limits (ui-spec: auth screens show a live `Retry-After`
 * countdown on a disabled submit). One module owns the parsing and the
 * countdown so every auth screen (login, register, resend) behaves the same.
 */

export const DEFAULT_RETRY_AFTER_SECONDS = 30

/**
 * Pull the countdown seconds out of a normalised ApiError.
 * @param {import('../../utils/errors').ApiError} apiError
 * @returns {number} Parsed Retry-After, or the documented default.
 */
export function retryAfterSeconds(apiError) {
  const parsed = apiError?.retryAfterSeconds
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_RETRY_AFTER_SECONDS
}

/**
 * Live cooldown clock for 429 responses. `start(seconds)` arms it; the form
 * disables inputs and the submit while `remaining > 0`; it clears itself at
 * zero. Mounts clean (0), survives re-renders, and never leaks its interval.
 *
 * @returns {{
 *   remaining: number,
 *   active: boolean,
 *   start: (seconds: number) => void,
 *   reset: () => void,
 * }}
 */
export function useAttemptCooldown() {
  const [remaining, setRemaining] = useState(0)
  const counting = remaining > 0

  useEffect(() => {
    if (!counting) return undefined
    const id = window.setInterval(() => {
      setRemaining((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [counting])

  const start = useCallback((seconds) => {
    setRemaining(Math.max(1, Math.round(seconds)))
  }, [])

  const reset = useCallback(() => setRemaining(0), [])

  return { remaining, active: remaining > 0, start, reset }
}
