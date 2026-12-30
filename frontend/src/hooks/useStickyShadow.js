import { useEffect, useState } from 'react'

/**
 * True while a `position: sticky` element (ref) is pinned to the top of the
 * viewport, so CSS can add a border/shadow once it "lifts" off the page.
 * Uses a sentinel placed just before the element.
 */
export default function useStickyShadow(ref, rootMargin = '-1px 0px 0px 0px') {
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return undefined
    const sentinel = document.createElement('div')
    sentinel.setAttribute('aria-hidden', 'true')
    sentinel.style.cssText = 'position:absolute;height:1px;width:1px;pointer-events:none;'
    node.parentElement?.insertBefore(sentinel, node)
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
      rootMargin,
    })
    observer.observe(sentinel)
    return () => {
      observer.disconnect()
      sentinel.remove()
    }
  }, [ref, rootMargin])

  return stuck
}
