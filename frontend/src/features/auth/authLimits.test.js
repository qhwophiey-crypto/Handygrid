import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  DEFAULT_RETRY_AFTER_SECONDS,
  retryAfterSeconds,
  useAttemptCooldown,
} from './authLimits'

// Seam: the shared 429 cooldown (ui-spec: "Try again in 24 s" on a disabled
// submit). One clock for login, register and (PR #5) resend.

describe('retryAfterSeconds', () => {
  it('uses the parsed Retry-After when present', () => {
    expect(retryAfterSeconds({ retryAfterSeconds: 24 })).toBe(24)
  })

  it('falls back to the documented default otherwise', () => {
    expect(retryAfterSeconds({ retryAfterSeconds: undefined })).toBe(
      DEFAULT_RETRY_AFTER_SECONDS,
    )
    expect(retryAfterSeconds(null)).toBe(DEFAULT_RETRY_AFTER_SECONDS)
  })
})

describe('useAttemptCooldown', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts inactive and ticks down to zero, then clears itself', () => {
    const { result } = renderHook(() => useAttemptCooldown())

    expect(result.current.active).toBe(false)
    expect(result.current.remaining).toBe(0)

    act(() => result.current.start(2))
    expect(result.current.active).toBe(true)
    expect(result.current.remaining).toBe(2)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.remaining).toBe(1)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.remaining).toBe(0)
    expect(result.current.active).toBe(false)
  })

  it('re-arms while already counting', () => {
    const { result } = renderHook(() => useAttemptCooldown())

    act(() => result.current.start(5))
    act(() => vi.advanceTimersByTime(2000))
    act(() => result.current.start(3))
    expect(result.current.remaining).toBe(3)

    act(() => vi.advanceTimersByTime(3000))
    expect(result.current.active).toBe(false)
  })

  it('reset clears an armed cooldown', () => {
    const { result } = renderHook(() => useAttemptCooldown())

    act(() => result.current.start(30))
    act(() => result.current.reset())
    expect(result.current.active).toBe(false)
    expect(result.current.remaining).toBe(0)
  })
})
