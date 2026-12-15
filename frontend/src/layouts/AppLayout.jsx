import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { brand, appVersion } from '../app/brand'
import BrandMark from '../components/BrandMark'
import Icon from '../components/common/Icon'
import ThemeToggle from '../components/ThemeToggle'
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
  // Portal shells mount the verification banner themselves; keep it single
  // on every non-portal page rendered through this layout.
  const isPortalPath = ['/app', '/provider', '/admin'].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  )

  // The drawer never survives a navigation.
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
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
      <header className="border-bottom">
        <div className="container d-flex align-items-center justify-content-between py-3">
          <a
            className="d-inline-flex align-items-center gap-2 text-decoration-none"
            href="/"
          >
            <BrandMark size={30} />
            <span
              className="fw-semibold"
              style={{
                fontFamily: 'var(--hg-font-display)',
                fontSize: 'var(--hg-text-lg)',
                letterSpacing: 'var(--hg-tracking-tight)',
                color: 'var(--hg-fg)',
              }}
            >
              {brand.name}
            </span>
          </a>
          <div className="d-flex align-items-center gap-2 gap-lg-3">
            {isPublicPath && (
              <>
                <nav className="d-none d-lg-flex align-items-center gap-3" aria-label="Public">
                  {PUBLIC_NAV_LINKS.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.end}
                      className={({ isActive }) =>
                        `text-decoration-none small fw-semibold${isActive ? ' text-hg-blue' : ''}`
                      }
                      style={({ isActive }) => (isActive ? undefined : { color: 'var(--hg-fg)' })}
                    >
                      {link.label}
                    </NavLink>
                  ))}
                </nav>
                <Link to="/auth/login" className="btn btn-sm btn-outline-primary">
                  Sign in
                </Link>
                <button
                  type="button"
                  className="btn btn-outline-secondary d-lg-none"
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
        {isPublicPath && menuOpen && (
          <nav
            id="hg-public-mobile-nav"
            aria-label="Public mobile"
            className="d-lg-none border-top hg-mobile-nav"
          >
            <div className="container py-2">
              <ul className="list-unstyled mb-0 d-flex flex-column">
                {PUBLIC_NAV_LINKS.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      end={link.end}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `d-flex align-items-center text-decoration-none py-2 fw-semibold${isActive ? ' text-hg-blue' : ''}`
                      }
                      style={({ isActive }) => (isActive ? undefined : { color: 'var(--hg-fg)' })}
                    >
                      {link.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}
      </header>
      {!isPortalPath ? <EmailVerificationBanner /> : null}
      {/* Not a main: the portal shells and the Foundation page own their
          one <main id="main"> each — the skip link lands past the portal nav
          (axe landmark rules, PR #9). Keyed by pathname: each route change
          remounts this wrapper and plays the rise/fade entrance. */}
      <div key={pathname} className="container py-5 flex-grow-1 hg-route-enter">
        <Outlet />
      </div>
      <footer className="border-top">
        <div className="container py-5">
          <div className="row g-4">
            <div className="col-12 col-md-6 col-lg-4">
              <span className="d-inline-flex align-items-center gap-2">
                <BrandMark size={30} />
                <span
                  className="fw-semibold"
                  style={{
                    fontFamily: 'var(--hg-font-display)',
                    fontSize: 'var(--hg-text-lg)',
                    letterSpacing: 'var(--hg-tracking-tight)',
                    color: 'var(--hg-fg)',
                  }}
                >
                  {brand.name}
                </span>
              </span>
              <p className="small mt-3 mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
                {brand.tagline} {brand.description}
              </p>
              <p className="small mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
                Based in Takoradi, Ghana — serving Sekondi-Takoradi and beyond.
              </p>
            </div>
            {FOOTER_COLUMNS.map((column) => (
              <nav
                key={column.heading}
                className="col-6 col-md-3 col-lg-2"
                aria-label={column.ariaLabel}
              >
                <h3 className="h6 fw-semibold mb-3" style={{ color: 'var(--hg-fg)' }}>
                  {column.heading}
                </h3>
                <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="small text-decoration-none fw-medium"
                        style={{ color: 'var(--hg-fg-muted)' }}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="border-top mt-4 pt-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span className="small" style={{ color: 'var(--hg-fg-muted)' }}>
              © 2026 HANDY GRID · Takoradi, Ghana
            </span>
            <span className="d-inline-flex align-items-center gap-3">
              <Link
                to="/terms"
                className="small text-decoration-none fw-medium"
                style={{ color: 'var(--hg-fg-muted)' }}
              >
                Terms
              </Link>
              <Link
                to="/privacy"
                className="small text-decoration-none fw-medium"
                style={{ color: 'var(--hg-fg-muted)' }}
              >
                Privacy
              </Link>
              <span className="hg-numeric small" style={{ color: 'var(--hg-fg-muted)' }}>
                v{appVersion}
              </span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
