import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useScrollProgress } from '../../hooks/useMotion'

/**
 * Shared v7 reading layout for legal documents. Renders the legal hero,
 * reading progress bar, table of contents with active-section tracking,
 * cross-document card, and closing actions around unchanged legal prose.
 */
export default function LegalLayout({
  eyebrow,
  title,
  subtitle,
  sections,
  otherDocument,
  children,
}) {
  const { hash, key } = useLocation()
  const pageRef = useRef(null)
  const progress = useScrollProgress(pageRef, { fromTop: true })
  const [activeId, setActiveId] = useState(sections[0]?.id || '')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const targets = sections.map((section) => document.getElementById(section.id)).filter(Boolean)
    if (targets.length === 0) return undefined

    const threshold = Math.min(window.innerHeight, 300)
    const updateActive = () => {
      let current = sections[0]?.id || ''
      for (const section of sections) {
        const target = document.getElementById(section.id)
        if (!target) continue
        if (target.getBoundingClientRect().top <= threshold) {
          current = section.id
        } else {
          break
        }
      }
      setActiveId(current)
    }

    const observer = new IntersectionObserver(updateActive, {
      rootMargin: `0px 0px -${Math.max(0, window.innerHeight - threshold)}px 0px`,
      threshold: 0,
    })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [sections])

  useEffect(() => {
    if (!hash) return
    let id
    try {
      id = decodeURIComponent(hash.slice(1))
    } catch {
      return
    }
    const target = document.getElementById(id)
    if (!target) return
    if (sections.some((section) => section.id === id)) {
      setActiveId(id)
    }
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1')
    }
    target.focus({ preventScroll: true })
    target.scrollIntoView({ behavior: 'auto', block: 'start' })
  }, [hash, key, sections])

  return (
    <main
      id="main"
      className="lp-page"
      ref={pageRef}
      style={{ '--lp-p': progress }}
    >
      <div className="lp-progress" aria-hidden="true">
        <b />
      </div>

      <section className="lp-hero" aria-labelledby="lp-title">
        <div className="ln-wrap lp-hero__inner">
          <p className="ln-eyebrow">{eyebrow}</p>
          <h1 id="lp-title" className="lp-hero__title">
            {title}
          </h1>
          <p className="lp-hero__subtitle">{subtitle}</p>
          <p className="lp-hero__meta">{sections.length} sections</p>
        </div>
      </section>

      <div className="ln-wrap lp-layout">
        <nav className="lp-toc" aria-label="On this page">
          <p className="lp-toc__label">On this page</p>
          <ul className="lp-toc__list">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="lp-toc__link"
                  aria-current={activeId === section.id ? 'location' : undefined}
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lp-content">
          {children}
          {otherDocument && (
            <aside className="lp-cross" aria-labelledby="lp-cross-title">
              <p className="lp-cross__eyebrow">Related document</p>
              <h2 id="lp-cross-title" className="lp-cross__title">
                {otherDocument.title}
              </h2>
              <p className="lp-cross__text">{otherDocument.description}</p>
              <Link to={otherDocument.to} className="ln-btn ln-btn--ghost">
                {otherDocument.cta}
              </Link>
            </aside>
          )}
        </div>
      </div>

      <footer className="lp-footer">
        <div className="ln-wrap lp-footer__inner">
          <Link to="/auth/login" className="ln-btn">
            Back to sign in
          </Link>
          <Link to="/contact" className="ln-btn ln-btn--ghost">
            Contact support
          </Link>
        </div>
      </footer>
    </main>
  )
}
