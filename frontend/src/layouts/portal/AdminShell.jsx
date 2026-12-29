import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import BrandMark from '../../components/BrandMark'
import ThemeToggle from '../../components/ThemeToggle'
import Icon from '../../components/common/Icon'
import CommandPalette from '../../components/CommandPalette'
import { useAdminAuth } from '../../context/AdminAuthContext'
import { navFromRegistry, navTarget } from '../../portals/navFromRegistry'

/**
 * Administration shell (tokyo-free-white layout): a dark navy fixed sidebar with
 * grouped, icon-led navigation, and a light topbar carrying header links,
 * page search, theme toggle and the account menu. Every page gets the
 * template's full-width title band (title + subtitle, plus the signed-in
 * avatar on the dashboard), driven by PAGE_META keyed on the registry paths.
 *
 * The nav is still registry-driven — groups/icons/meta here are presentation
 * only, and any registry entry that isn't mapped falls into a final "More"
 * group so pages are never lost. Below `lg` the sidebar becomes an off-canvas
 * drawer (Escape or backdrop tap closes it); the header links collapse away
 * at the same breakpoint, like the template.
 */

const GROUPS = [
  { label: 'Overview', paths: [''] },
  { label: 'Marketplace', paths: ['customers', 'providers', 'verification'] },
  {
    label: 'Operations',
    paths: ['bookings', 'categories', 'transactions', 'disputes', 'reviews'],
  },
  { label: 'Account', paths: ['profile', 'admins'] },
]

const ICONS = {
  '': 'grid-1x2-fill',
  customers: 'people-fill',
  providers: 'person-badge-fill',
  verification: 'shield-check',
  bookings: 'calendar-check-fill',
  categories: 'tags-fill',
  transactions: 'credit-card-2-front-fill',
  disputes: 'exclamation-octagon-fill',
  reviews: 'star-fill',
  profile: 'person-circle',
  admins: 'person-badge',
}

/** Per-page band copy, keyed on the registry path. */
const PAGE_META = {
  '': {
    title: 'Dashboard overview',
    subtitle:
      'Marketplace health at a glance: customers, providers, bookings and money in motion.',
  },
  customers: {
    title: 'Customer management',
    subtitle:
      'Search customer accounts, inspect activity, and suspend or reactivate access. '
      + 'Suspensions require a reason and are written to the audit trail.',
  },
  providers: {
    title: 'Provider directory',
    subtitle:
      'Search and filter every HandyGrid provider. Phone numbers and locations are '
      + 'concealed by default and every reveal is audited.',
  },
  verification: {
    title: 'Provider verification queue',
    subtitle:
      'Applications awaiting a decision. Approval requires at least one submitted '
      + 'document; rejection requires a reason sent to the provider.',
  },
  bookings: {
    title: 'Booking management',
    subtitle:
      'Read-only directory with full status history. Bookings cannot be edited here. '
      + 'the only available action is escalating a pending or active booking to dispute '
      + 'resolution, which requires a reason and is audited.',
  },
  categories: {
    title: 'Categories & services',
    subtitle:
      'The service categories customers browse on HandyGrid. Edits become '
      + 'live once the categories API is connected.',
  },
  transactions: {
    title: 'Transactions & payment monitoring',
    subtitle:
      'Money in escrow: collected, released, commission owed and refunded are kept '
      + 'distinct. Refunds require a reason and are written to the audit trail.',
  },
  disputes: {
    title: 'Dispute resolution',
    subtitle:
      'Customer and provider disputes with their booking evidence. Every decision (resolve, '
      + 'dismiss or reopen) requires a written note that becomes the audit record.',
  },
  reviews: {
    title: 'Reviews & ratings',
    subtitle:
      'Moderate customer reviews across the marketplace. Hiding a review requires a '
      + 'written reason that becomes the audit record; hidden reviews can be restored.',
  },
  profile: {
    title: 'Administrator profile',
    subtitle: 'Your identity and session in the Administration Portal.',
  },
  admins: {
    title: 'Administrator accounts',
    subtitle: 'Create and review administrator accounts. Restricted to Super Administrators.',
  },
}

function initialsOf(user) {
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  const base = user?.displayName || fullName || user?.email || 'A'
  return base
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function displayNameOf(user) {
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  return user?.displayName || fullName || user?.email || 'Administrator'
}

export default function AdminShell({ basePath, portalLabel, entries }) {
  const [drawerOpen, setDrawerOpen] = useState(false) // <lg off-canvas
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')

  const location = useLocation()
  const { admin, logout } = useAdminAuth()
  const user = admin
  const isSuperAdmin = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN'

  const ordered = useMemo(
    () =>
      navFromRegistry(entries).filter(
        (entry) => entry.path !== 'admins' || isSuperAdmin,
      ),
    [entries, isSuperAdmin],
  )

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = (entry) =>
      !q || String(entry.nav.label).toLowerCase().includes(q)
    const mapped = GROUPS.map((group) => ({
      label: group.label,
      items: ordered.filter(
        (entry) => group.paths.includes(entry.path) && matches(entry),
      ),
    })).filter((group) => group.items.length > 0)
    const known = new Set(GROUPS.flatMap((group) => group.paths))
    const rest = ordered.filter((entry) => !known.has(entry.path) && matches(entry))
    if (rest.length > 0) mapped.push({ label: 'More', items: rest })
    return mapped
  }, [ordered, query])

  // Which registry path is currently active → page band copy.
  const activePath = useMemo(() => {
    const rel = location.pathname.startsWith(basePath)
      ? location.pathname.slice(basePath.length).replace(/^\/+/, '')
      : ''
    const clean = rel.replace(/\/+$/, '')
    if (clean === '') return ''
    const firstSegment = clean.split('/')[0]
    if (ordered.some((entry) => entry.path === clean)) return clean
    if (ordered.some((entry) => entry.path === firstSegment)) return firstSegment
    return clean
  }, [location.pathname, basePath, ordered])

  const isHome = activePath === ''
  const meta = PAGE_META[activePath] || {
    title:
      ordered.find((entry) => entry.path === activePath)?.nav?.label ||
      portalLabel ||
      'Administration',
    subtitle: '',
  }

  const close = () => setDrawerOpen(false)

  // The drawer is a fixed sidebar under `lg`, so modality is manual: Escape
  // closes it (backdrop tap and link activation do too).
  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  const toggleNav = () => setDrawerOpen((value) => !value)

  const pageTitle = isHome
    ? `Welcome, ${displayNameOf(user)}!`
    : meta.title
  const pageSubtitle = isHome
    ? `Signed in as ${user?.role || 'ADMIN'}. Figures stay at zero until the admin API is connected.`
    : meta.subtitle

  return (
    <div
      className={`hg-admin-shell${searchOpen ? ' is-searching' : ''}`}
    >
      <aside
        id="admin-sidebar"
        className={`hg-admin-sidebar${drawerOpen ? ' is-open' : ''}`}
      >
        <div className="hg-admin-sidebar-brand">
          <BrandMark size={36} />
          <span className="hg-admin-sidebar-wordmark">
            HandyGrid
            <span className="hg-admin-sidebar-sub">Administration</span>
          </span>
        </div>

        <hr className="hg-admin-sidebar-divider" />

        <div className="hg-admin-sidebar-scroll">
          <nav aria-label={`${portalLabel} navigation`}>
            {groups.map((group) => (
              <div className="hg-admin-nav-group" key={group.label}>
                <p className="hg-admin-nav-heading">{group.label}</p>
                <ul className="list-unstyled mb-0">
                  {group.items.map((entry) => (
                    <li key={entry.path || 'index'}>
                      <NavLink
                        to={navTarget(basePath, entry.path)}
                        end={entry.path === ''}
                        onClick={close}
                        className={({ isActive }) =>
                          `hg-admin-nav-link${isActive ? ' is-active' : ''}`
                        }
                      >
                        <Icon name={ICONS[entry.path] || 'circle'} />
                        <span>{entry.nav.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {groups.length === 0 && (
              <p className="hg-admin-nav-empty">No pages match “{query}”.</p>
            )}
          </nav>
        </div>
      </aside>

      <div className="hg-admin-main">
        <header className="hg-admin-topbar">
          <nav className="hg-admin-topbar-menu" aria-label="Quick navigation">
            {[
              { path: '', label: 'Overview' },
              { path: 'customers', label: 'Customers' },
              { path: 'providers', label: 'Providers' },
            ].map((item) => (
              <NavLink
                key={item.path || 'index'}
                to={navTarget(basePath, item.path)}
                end={item.path === ''}
                className={({ isActive }) =>
                  `hg-admin-topbar-link${isActive ? ' is-active' : ''}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hg-admin-topbar-actions">
            <CommandPalette entries={entries} basePath={basePath} />
            <div className={`hg-admin-topbar-search${searchOpen ? ' is-open' : ''}`}>
              {!searchOpen ? (
                <button
                  type="button"
                  className="hg-admin-icon-btn"
                  aria-label="Search pages"
                  onClick={() => setSearchOpen(true)}
                >
                  <Icon name="search" />
                </button>
              ) : (
                <>
                  <Icon name="search" />
                  <input
                    type="search"
                    autoFocus
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        setQuery('')
                        setSearchOpen(false)
                      }
                    }}
                    placeholder="Search administration…"
                    aria-label="Search administration pages"
                  />
                </>
              )}
            </div>
            <ThemeToggle />
            <div className="d-flex align-items-center gap-2">
              <span
                aria-hidden="true"
                className="hg-admin-account-text d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold"
                style={{ width: '2rem', height: '2rem', background: 'var(--hg-bg-muted)' }}
              >
                {initialsOf(user)}
              </span>
              <span className="hg-admin-account-text">
                <span className="hg-admin-account-name">
                  {displayNameOf(user)}
                </span>
                <span className="hg-admin-account-role">
                  {user?.role || 'Administrator'}
                </span>
              </span>
              <button
                type="button"
                className="btn btn-sm hg-btn-outline"
                data-testid="admin-sign-out"
                onClick={() => logout()}
              >
                Sign out
              </button>
            </div>
            <button
              type="button"
              className="hg-admin-menu-btn"
              aria-label="Toggle navigation"
              aria-controls="admin-sidebar"
              aria-expanded={drawerOpen}
              onClick={toggleNav}
            >
              <Icon name={drawerOpen ? 'x-lg' : 'list'} />
            </button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="hg-admin-content">
          <div className="hg-admin-page-band">
            <div className="hg-admin-page-band-inner" key={location.pathname}>
              {isHome && (
                <span className="hg-admin-band-avatar" aria-hidden="true">
                  {user?.profileImageUrl ? (
                    <img src={user.profileImageUrl} alt="" />
                  ) : (
                    initialsOf(user)
                  )}
                </span>
              )}
              <div>
                <h1 className="hg-admin-band-title">{pageTitle}</h1>
                {pageSubtitle && (
                  <p className="hg-admin-band-subtitle">{pageSubtitle}</p>
                )}
              </div>
            </div>
          </div>
          <div key={location.pathname} className="hg-route-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {drawerOpen && (
        <button
          type="button"
          className="hg-admin-backdrop"
          aria-label="Close navigation"
          onClick={close}
        />
      )}
    </div>
  )
}
