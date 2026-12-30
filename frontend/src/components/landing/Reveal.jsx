import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../hooks/useMotion'

/**
 * Reveal-on-scroll wrapper for the v7 landing page. Adds `ln-reveal--in`
 * the first time the node enters the viewport. The hidden state exists only
 * under prefers-reduced-motion: no-preference (landing.scss), so
 * reduced-motion users and jsdom (no IntersectionObserver) always see the
 * final state. `delay` staggers siblings in milliseconds.
 */
export default function Reveal({ children, delay = 0, className = '', as: Tag = 'div', ...rest }) {
  const ref = useRef(null)
  const reduced = useReducedMotion()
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
            observer.disconnect()
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      className={`ln-reveal${inView || reduced ? ' ln-reveal--in' : ''}${className ? ` ${className}` : ''}`}
      style={delay ? { '--ln-delay': `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  )
}
