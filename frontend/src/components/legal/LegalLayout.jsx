import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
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
  const pageRef = useRef(null)
  const progress = useScrollProgress(pageRef, { fromTop: true })
  const [activeId, setActiveId] = useState(sections[0]?.id || '')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const targets = sections.map((section) => document.getElementById(section.id)).filter(Boolean)
    if (targets.length === 0) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 },
    )
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [sections])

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

      <header className="lp-hero" aria-labelledby="lp-title">
        <div className="ln-wrap lp-hero__inner">
          <p className="ln-eyebrow">{eyebrow}</p>
          <h1 id="lp-title" className="lp-hero__title">
            {title}
          </h1>
          <p className="lp-hero__subtitle">{subtitle}</p>
          <p className="lp-hero__meta">{sections.length} sections</p>
        </div>
      </header>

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
