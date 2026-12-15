import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Animates a displayed number toward `value` (v5 count-up port) with an
 * ease-out curve. Reduced-motion users — and environments without
 * requestAnimationFrame — get the final value immediately. When `value`
 * changes mid-flight the animation continues from the displayed number.
 *
 * @param {number} value target value
 * @param {{ duration?: number, enabled?: boolean }} [options]
 * @returns {number} the currently displayed (rounded) value
 */
export default function useCountUp(value, { duration = 900, enabled = true } = {}) {
  const [displayed, setDisplayed] = useState(() => (enabled ? 0 : value))
  const displayedRef = useRef(displayed)
  const rafRef = useRef(null)

  useEffect(() => {
    displayedRef.current = displayed
  }, [displayed])

  useEffect(() => {
    if (!enabled || prefersReducedMotion() || duration <= 0 || typeof requestAnimationFrame !== 'function') {
      setDisplayed(value)
      displayedRef.current = value
      return undefined
    }
    const from = displayedRef.current
    if (from === value) return undefined
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = Math.round(from + (value - from) * eased)
      setDisplayed(next)
      displayedRef.current = next
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [value, duration, enabled])

  return displayed
}
