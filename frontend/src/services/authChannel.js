/**
 * Cross-tab auth events (grill Q31 / flow 2): logout in one tab signs out every
 * tab at this origin. Primary transport BroadcastChannel; fallback a
 * `storage` event (browsers without BroadcastChannel, and any listener that
 * missed the channel message). Both carries a timestamp so a subscriber that
 * receives the same logout twice handles it once. Nothing sensitive travels —
 * only `{ type: 'LOGOUT', at }` and the timestamp under STORAGE_KEY (a plain
 * UI event marker, never a token).
 */

const CHANNEL_NAME = 'hg-auth'
const STORAGE_KEY = 'hg-auth-logout-at'

/** Call-time detection: jsdom (tests) and older browsers lack the API. */
function broadcastChannel() {
  if (typeof window === 'undefined' || typeof window.BroadcastChannel !== 'function') {
    return null
  }
  try {
    return new window.BroadcastChannel(CHANNEL_NAME)
  } catch {
    return null
  }
}

/**
 * Announce a local logout to every OTHER tab. Same-tab delivery does not
 * happen (BroadcastChannel skips the sender; `storage` never fires in the
 * window that wrote), so the announcing tab's own state change stays its job.
 */
export function announceLogout() {
  const at = Date.now()
  const channel = broadcastChannel()
  if (channel) {
    channel.postMessage({ type: 'LOGOUT', at })
    channel.close()
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, String(at))
  } catch {
    // Private mode / storage full: the BroadcastChannel path already ran.
  }
}

/**
 * Subscribe to remote logouts from other tabs.
 * @param {() => void} callback Called once per logout event.
 * @returns {() => void} Unsubscribe.
 */
export function subscribeToLogout(callback) {
  let lastAt = 0

  /** @param {number} at */
  function handle(at) {
    if (Number.isFinite(at) && at > lastAt) {
      lastAt = at
      callback()
    }
  }

  const cleanups = []

  const channel = broadcastChannel()
  if (channel) {
    channel.onmessage = (event) => {
      if (event.data?.type === 'LOGOUT') {
        handle(Number(event.data.at))
      }
    }
    cleanups.push(() => channel.close())
  }

  function onStorage(event) {
    if (event.key === STORAGE_KEY && event.newValue) {
      handle(Number(event.newValue))
    }
  }
  window.addEventListener('storage', onStorage)
  cleanups.push(() => window.removeEventListener('storage', onStorage))

  return () => {
    cleanups.forEach((cleanup) => cleanup())
  }
}
