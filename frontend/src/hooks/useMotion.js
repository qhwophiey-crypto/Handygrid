import { useEffect, useRef, useState } from 'react'

/**
 * Motion primitives for the v7 landing page. Everything here drives
 * transforms and opacity only (compositor-friendly), reads layout inside a
 * single rAF per frame, and collapses to a no-op under reduced motion.
 */

/** True when the user has not asked for reduced motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  return reduced
}

/** True once (or whenever) the element is inside the viewport. */
export function useInView(ref, { threshold = 0.2, once = true, rootMargin = '0px' } = {}) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setInView(true)
            if (once) observer.disconnect()
          } else if (!once) {
            setInView(false)
          }
        })
      },
      { threshold, rootMargin },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref, threshold, once, rootMargin])
  return inView
}

/**
 * Scroll progress of an element through the viewport: 0 when its top
 * reaches the bottom of the window, 1 when its bottom reaches the top.
 * Returned as a state value updated inside requestAnimationFrame.
 */
export function useScrollProgress(ref, { disabled = false, fromTop = false } = {}) {
  const [progress, setProgress] = useState(0)
  const frame = useRef(null)

  useEffect(() => {
    if (disabled) return undefined
    const measure = () => {
      frame.current = null
      const node = ref.current
      if (!node) return
      const rect = node.getBoundingClientRect()
      const viewport = window.innerHeight || 1
      // fromTop: for a section that starts at the top of the page, so 0 is
      // "nothing scrolled" and 1 is "scrolled out" (the hero).
      const travelled = fromTop ? -rect.top : viewport - rect.top
      const total = fromTop ? rect.height : viewport + rect.height
      const next = Math.min(1, Math.max(0, travelled / (total || 1)))
      setProgress((current) => (Math.abs(current - next) > 0.001 ? next : current))
    }
    const schedule = () => {
      if (frame.current === null) frame.current = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    }
  }, [ref, disabled, fromTop])

  return progress
}

/** Eased count from 0 to `target` while `active` is true. */
export function useCountUp(target, active, { duration = 1400, disabled = false } = {}) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!active) return undefined
    if (disabled) {
      setValue(target)
      return undefined
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 4)
      setValue(Math.round(target * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, active, duration, disabled])
  return value
}

/**
 * Pointer-tracked spotlight: writes --mx / --my (pixels, relative to the
 * node) on pointermove so CSS can paint a radial highlight under the cursor.
 */
export function useSpotlight(ref) {
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    let frame = null
    let event = null
    const paint = () => {
      frame = null
      if (!event) return
      const rect = node.getBoundingClientRect()
      node.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      node.style.setProperty('--my', `${event.clientY - rect.top}px`)
    }
    const onMove = (e) => {
      event = e
      if (frame === null) frame = requestAnimationFrame(paint)
    }
    const onLeave = () => {
      node.style.removeProperty('--mx')
      node.style.removeProperty('--my')
    }
    node.addEventListener('pointermove', onMove)
    node.addEventListener('pointerleave', onLeave)
    return () => {
      node.removeEventListener('pointermove', onMove)
      node.removeEventListener('pointerleave', onLeave)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [ref])
}
