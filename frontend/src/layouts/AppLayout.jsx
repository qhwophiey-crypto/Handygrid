import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { brand, appVersion } from '../app/brand'
import BrandMark from '../components/BrandMark'
import Icon from '../components/common/Icon'
import ThemeToggle from '../components/ThemeToggle'
import { ArrowRight, X } from '../components/common/LucideIcons.jsx'
import EmailVerificationBanner from '../components/auth/EmailVerificationBanner'

/**
 * Base app layout (PR #0): skip link, branded header with the theme toggle,
 * main region, quiet footer. The portal shells (customer / provider / admin)
 * build on this in PR #7 — nav registries replace the placeholder.
 *
 * The admin and provider portals own the full viewport (their shells fix
 * a sidebar and a topbar), so they render without this chrome.
 *
 * v5 port: public pages get a mobile hamburger + slide-down drawer and
 * the full footer; the content wrapper is keyed by pathname so each
 * route change plays the rise/fade entrance (.hg-route-enter).
 */
const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/services', label: 'Browse Services' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
  { to: '/for-providers', label: 'For Providers' },
  { to: '/contact', label: 'Contact' },
]

const FOOTER_COLUMNS = [
  {
    heading: 'Marketplace',
    ariaLabel: 'Marketplace',
    links: [
      { to: '/', label: 'Home' },
      { to: '/services', label: 'Browse Services' },
      { to: '/how-it-works', label: 'How It Works' },
      { to: '/for-providers', label: 'For Providers' },
      { to: '/contact', label: 'Contact' },
    ],
  },
  {
    heading: 'Account',
    ariaLabel: 'Account',
    links: [
      { to: '/auth/login', label: 'Sign in' },
      { to: '/auth/register', label: 'Create account' },
    ],
  },
  {
    heading: 'Company',
    ariaLabel: 'Company',
    links: [
      { to: '/about', label: 'About' },
      { to: '/terms', label: 'Terms' },
      { to: '/privacy', label: 'Privacy' },
    ],
  },
]

export default function AppLayout() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const closeButtonRef = useRef(null)
  const isFullViewportPortal =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/provider' ||
    pathname.startsWith('/provider/')
  // Public pages (home, browse, static) get the marketing nav; the portal
  // and auth subtrees keep the bare brand + theme-toggle header exactly.
  const isPublicPath = !['/app', '/provider', '/admin', '/auth'].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  )
  const isHome = pathname === '/'
  // Portal shells mount the verification banner themselves; keep it single
  // on every non-portal page rendered through this layout.
  const isPortalPath = ['/app', '/provider', '/admin'].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  )

  // The drawer never survives a navigation.
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  // Glass header once the page has moved.
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    closeButtonRef.current?.focus()
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  if (isFullViewportPortal) {
    return (
      <div className="hg-portal-root">
        <a className="hg-skip-link" href="#main">
          Skip to main content
        </a>
        <Outlet />
      </div>
    )
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <a className="hg-skip-link" href="#main">
        Skip to main content
      </a>
      <header
        className={`ln-header${isHome ? ' is-overlay' : ''}${scrolled ? ' is-scrolled' : ''}`}
      >
        <div className="ln-wrap">
          <div className="ln-header__bar">
            <Link to="/" className="ln-brand" aria-label={`${brand.name} home`}>
              <BrandMark size={30} />
              <span className="ln-brand__name">{brand.name}</span>
            </Link>

            {isPublicPath && (
              <nav className="ln-nav" aria-label="Public">
                {PUBLIC_NAV_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>
            )}

            <div className="ln-header__actions">
              {isPublicPath && (
                <>
                  <Link
                    to="/auth/login"
                    className="ln-signin d-none d-sm-inline-flex"
                  >
                    Sign in
                  </Link>
                  <button
                    type="button"
                    className="ln-header__toggle ln-burger"
                    aria-label="Toggle navigation menu"
                    aria-expanded={menuOpen}
                    aria-controls="hg-public-mobile-nav"
                    onClick={() => setMenuOpen((open) => !open)}
                  >
                    <Icon name={menuOpen ? 'x' : 'list'} />
                  </button>
                </>
              )}
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      {isPublicPath && menuOpen && (
        <nav
          id="hg-public-mobile-nav"
          aria-label="Public mobile"
          className="ln-drawer"
          role="dialog"
          aria-modal="true"
        >
          <div className="ln-drawer__top">
            <Link to="/" className="ln-brand" onClick={() => setMenuOpen(false)}>
              <BrandMark size={30} />
              <span className="ln-brand__name">{brand.name}</span>
            </Link>
            <span style={{ display: 'inline-flex', gap: '0.5rem' }}>
              <ThemeToggle />
              <button
                ref={closeButtonRef}
                type="button"
                className="ln-header__toggle"
                aria-label="Close navigation menu"
                onClick={() => setMenuOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </span>
          </div>
          <ul>
            {PUBLIC_NAV_LINKS.map((link, i) => (
              <li key={link.to} style={{ '--i': i }}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                >
                  <span>{link.label}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </NavLink>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: '1.6rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            <Link to="/auth/login" className="ln-btn" onClick={() => setMenuOpen(false)}>
              Sign in
            </Link>
            <Link to="/auth/register" className="ln-btn ln-btn--ghost" onClick={() => setMenuOpen(false)}>
              Create account
            </Link>
          </p>
        </nav>
      )}

      {!isPortalPath ? <EmailVerificationBanner /> : null}
      {/* Not a main: the portal shells and the Foundation page own their
          one <main id="main"> each — the skip link lands past the portal nav
          (axe landmark rules, PR #9). Keyed by pathname: each route change
          remounts this wrapper and plays the rise/fade entrance. The landing
          page is full-bleed and manages its own rhythm. */}
      {isHome ? (
        <div key={pathname} className="flex-grow-1 hg-route-enter">
          <Outlet />
        </div>
      ) : (
        <div key={pathname} className="container py-5 flex-grow-1 hg-route-enter">
          <Outlet />
        </div>
      )}
      <footer className="ln-footer">
        <div className="ln-wrap">
          <div className="ln-footer__grid">
            <div>
              <span className="ln-footer__word">{brand.name}</span>
              <p className="ln-footer__blurb">
                {brand.tagline} {brand.description} Based in Takoradi, Ghana, serving
                Sekondi-Takoradi and beyond.
              </p>
            </div>
            {FOOTER_COLUMNS.map((column) => (
              <nav key={column.heading} aria-label={column.ariaLabel}>
                <h3>{column.heading}</h3>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link to={link.to}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="ln-footer__base">
            <span>© 2026 {brand.name} · Takoradi, Ghana</span>
            <span style={{ display: 'inline-flex', gap: '1.2rem' }}>
              <Link to="/terms">Terms</Link>
              <Link to="/privacy">Privacy</Link>
              <span className="hg-numeric">v{appVersion}</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
