import { Outlet, useLocation } from 'react-router'
import { brand, appVersion } from '../app/brand'
import BrandMark from '../components/BrandMark'
import ThemeToggle from '../components/ThemeToggle'

/**
 * Base app layout (PR #0): skip link, branded header with the theme toggle,
 * main region, quiet footer. The portal shells (customer / provider / admin)
 * build on this in PR #7 — nav registries replace the placeholder.
 *
 * The admin portal owns the full viewport (its Tokyo shell fixes a dark
 * sidebar and a topbar), so it renders without this chrome.
 */
export default function AppLayout() {
  const { pathname } = useLocation()
  const isAdminPortal =
    pathname === '/admin' || pathname.startsWith('/admin/')

  if (isAdminPortal) {
    return (
      <div className="hg-admin-root">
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
          <ThemeToggle />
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
            {brand.name} — {brand.tagline}
          </span>
          <span className="hg-numeric" style={{ color: 'var(--hg-fg-muted)' }}>
            v{appVersion}
          </span>
        </div>
      </footer>
    </div>
  )
}
