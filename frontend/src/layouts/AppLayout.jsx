import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { brand, appVersion } from '../app/brand'
import BrandMark from '../components/BrandMark'
import ThemeToggle from '../components/ThemeToggle'

/**
 * Base app layout (PR #0): skip link, branded header with the theme toggle,
 * main region, quiet footer. The portal shells (customer / provider / admin)
 * build on this in PR #7 — nav registries replace the placeholder.
 *
 * The admin and provider portals own the full viewport (their shells fix
 * a sidebar and a topbar), so they render without this chrome.
 */
const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/services', label: 'Browse Services' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
  { to: '/for-providers', label: 'For Providers' },
  { to: '/contact', label: 'Contact' },
]

export default function AppLayout() {
  const { pathname } = useLocation()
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
          <div className="d-flex align-items-center gap-3">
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
                <Link to="/auth/login" className="btn btn-sm btn-outline-primary d-none d-md-inline-flex">
                  Sign in
                </Link>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      {/* Not a main: the portal shells and the Foundation page own their
          one <main id="main"> each — the skip link lands past the portal nav
          (axe landmark rules, PR #9). */}
      <div className="container py-5 flex-grow-1">
        <Outlet />
      </div>
      <footer className="border-top">
        <div className="container py-3 d-flex flex-wrap justify-content-between gap-2">
          <span style={{ color: 'var(--hg-fg-muted)' }}>
            {brand.name}. {brand.tagline}
          </span>
          <span className="hg-numeric" style={{ color: 'var(--hg-fg-muted)' }}>
            v{appVersion}
          </span>
        </div>
      </footer>
    </div>
  )
}
