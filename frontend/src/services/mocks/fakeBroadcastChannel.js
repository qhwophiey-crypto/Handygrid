/**
 * Test-only fake BroadcastChannel: same-name instances deliver to each other
 * but never to the sender (the real API's contract). Imported only by tests,
 * so it never reaches a production bundle.
 */
const REGISTRY = new Map()

export class FakeBroadcastChannel {
  constructor(name) {
    this.name = name
    this.onmessage = null
    this.closed = false
    const peers = REGISTRY.get(name) ?? []
    peers.push(this)
    REGISTRY.set(name, peers)
  }

  /** @param {unknown} data */
  postMessage(data) {
    if (this.closed) return
    for (const peer of REGISTRY.get(this.name) ?? []) {
      if (peer !== this && !peer.closed && typeof peer.onmessage === 'function') {
        peer.onmessage({ data })
      }
    }
  }

  close() {
    this.closed = true
    const peers = (REGISTRY.get(this.name) ?? []).filter((peer) => peer !== this)
    REGISTRY.set(this.name, peers)
  }
}

/** Drop every channel between tests. */
export function resetFakeChannels() {
  REGISTRY.clear()
}
