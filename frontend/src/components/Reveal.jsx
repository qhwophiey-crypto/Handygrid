import { useEffect, useRef, useState } from 'react'

/**
 * Reveal-on-scroll wrapper (v5 motion port): fades/rises its children in
 * the first time they enter the viewport (once-only). The hidden state
 * exists only under `prefers-reduced-motion: no-preference` (app.scss
 * `.hg-reveal`), so reduced-motion users — and environments without
 * IntersectionObserver (jsdom) — always see the final state: when the
 * observer API is unavailable the content is revealed immediately.
 */
export default function Reveal({ children, className = '', ...rest }) {
  const ref = useRef(null)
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
    <div
      ref={ref}
      className={`hg-reveal${inView ? ' hg-reveal-in' : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </div>
  )
}
