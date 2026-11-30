import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useTheme } from './useTheme'

// Seam: the public hook contract — default 'system', persistence, application
// via data-bs-theme, following the OS while in system mode.

// Browsers return the SAME MediaQueryList object for a query, and its
// .matches flips when the OS preference changes — the mock mirrors that.
function mockMatchMedia(initialMatches) {
  const listeners = []
  const mq = {
    matches: initialMatches,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: (_type, handler) => listeners.push(handler),
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }
  vi.stubGlobal('matchMedia', vi.fn(() => mq))
  return {
    /** Flip the OS preference, like the browser does on the same MQL object. */
    setMatches(matches) {
      mq.matches = matches
      listeners.forEach((handler) => handler({ matches }))
    },
  }
}

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  it('defaults to system and resolves to light when the OS prefers light', () => {
    mockMatchMedia(false)

    const { result } = renderHook(() => useTheme())

    expect(result.current.preference).toBe('system')
    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.bsTheme).toBe('light')
  })

  it('respects the stored preference', () => {
    localStorage.setItem('handygrid.theme', 'dark')
    mockMatchMedia(false)

    const { result } = renderHook(() => useTheme())

    expect(result.current.preference).toBe('dark')
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.bsTheme).toBe('dark')
  })

  it('persists a manual choice and applies it', () => {
    mockMatchMedia(true)

    const { result } = renderHook(() => useTheme())

    act(() => result.current.setPreference('light'))

    expect(localStorage.getItem('handygrid.theme')).toBe('light')
    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.bsTheme).toBe('light')
  })

  it('returns to the OS preference when set back to system', () => {
    localStorage.setItem('handygrid.theme', 'dark')
    mockMatchMedia(false)

    const { result } = renderHook(() => useTheme())

    act(() => result.current.setPreference('system'))

    expect(localStorage.getItem('handygrid.theme')).toBeNull()
    expect(result.current.theme).toBe('light')
  })

  it('follows the OS while in system mode', () => {
    const media = mockMatchMedia(true)

    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('dark')

    act(() => {
      // The OS flips to light preference (same MQL object, matches updated).
      media.setMatches(false)
    })

    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.bsTheme).toBe('light')
  })
})
