import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeBroadcastChannel, resetFakeChannels } from './mocks/fakeBroadcastChannel'
import { announceLogout, subscribeToLogout } from './authChannel'

// Seam: the cross-tab channel (grill Q31). jsdom has no real BroadcastChannel,
// so these tests stub a faithful fake (peers only, never the sender) and drive
// the storage-event fallback directly.

const STORAGE_KEY = 'hg-auth-logout-at'

beforeEach(() => {
  resetFakeChannels()
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)
  window.localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

describe('authChannel', () => {
  it('delivers a logout to other tabs via BroadcastChannel', () => {
    const received = []
    subscribeToLogout(() => received.push('logged-out'))

    // Another tab announces; the announcing tab's own channel gets nothing.
    const otherTab = new BroadcastChannel('hg-auth')
    otherTab.postMessage({ type: 'LOGOUT', at: Date.now() })
    otherTab.close()

    expect(received).toEqual(['logged-out'])
  })

  it('delivers via the storage event when BroadcastChannel is unavailable', () => {
    vi.stubGlobal('BroadcastChannel', undefined)

    const received = []
    subscribeToLogout(() => received.push('logged-out'))

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: String(Date.now()),
      }),
    )

    expect(received).toEqual(['logged-out'])
  })

  it('announceLogout posts a LOGOUT message and writes the storage marker', () => {
    const seen = []
    const peer = new BroadcastChannel('hg-auth')
    peer.onmessage = (event) => seen.push(event.data)

    announceLogout()

    expect(seen).toHaveLength(1)
    expect(seen[0].type).toBe('LOGOUT')
    expect(window.localStorage.getItem(STORAGE_KEY)).toMatch(/^\d+$/)
    // Same-tab self-delivery is prevented by the browser guarantees themselves
    // (BroadcastChannel never delivers to the sender; `storage` never fires in
    // the writing window) — not something a same-window fake can model.
  })

  it('handles the same logout event only once (BroadcastChannel + storage)', () => {
    const received = []
    subscribeToLogout(() => received.push('logged-out'))

    const at = Date.now()
    const peer = new BroadcastChannel('hg-auth')
    peer.postMessage({ type: 'LOGOUT', at })
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEY, newValue: String(at) }),
    )

    expect(received).toEqual(['logged-out'])
  })

  it('ignores unrelated storage keys and non-logout messages', () => {
    const received = []
    subscribeToLogout(() => received.push('logged-out'))

    window.dispatchEvent(
      new StorageEvent('storage', { key: 'something-else', newValue: '1' }),
    )
    const peer = new BroadcastChannel('hg-auth')
    peer.postMessage({ type: 'SOMETHING_ELSE', at: Date.now() })

    expect(received).toEqual([])
  })

  it('stops delivering after unsubscribe', () => {
    const received = []
    const unsubscribe = subscribeToLogout(() => received.push('logged-out'))

    unsubscribe()
    const peer = new BroadcastChannel('hg-auth')
    peer.postMessage({ type: 'LOGOUT', at: Date.now() })

    expect(received).toEqual([])
  })
})
