import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import BrandMark from '../../components/BrandMark'
import ThemeToggle from '../../components/ThemeToggle'
import AccountMenu from '../../components/portals/AccountMenu'
import Icon from '../../components/common/Icon'
import CommandPalette from '../../components/CommandPalette'
import { useAuth } from '../../context/AuthContext'
import { navFromRegistry, navTarget } from '../../portals/navFromRegistry'
import EmailVerificationBanner from '../../components/auth/EmailVerificationBanner'

/**
 * Provider portal shell with device-recommended responsive navigation:
 * - Desktop (>= 992px): Collapsible sidebar (expanded 272px <-> collapsed 76px rail)
 * - Tablet (768px - 991.98px): Navigation rail (76px) with expand-to-sidebar toggle
 * - Mobile (< 768px): Hamburger menu with slide-out drawer
 *
 * Navigation items remain strictly registry-driven from `providerRoutes.jsx`.
 */

const GROUPS = [
  { label: 'Overview', paths: [''] },
  { label: 'Work & Schedule', paths: ['bookings', 'services', 'availability', 'inbox', 'tracking', 'notifications'] },
  { label: 'Growth & Pay', paths: ['earnings', 'reviews'] },
  { label: 'Account', paths: ['profile', 'verification'] },
]

const ICONS = {
  '': 'grid-1x2-fill',
  profile: 'person-badge-fill',
  services: 'tools',
  availability: 'calendar-week-fill',
  bookings: 'calendar-check-fill',
  inbox: 'chat-dots-fill',
  tracking: 'geo-alt-fill',
  notifications: 'bell-fill',
  earnings: 'wallet2',
  reviews: 'star-fill',
  verification: 'shield-check',
}

const PAGE_META = {
  '': {
    title: 'Provider overview',
    subtitle: 'Track incoming job requests, today’s schedule, earnings, and verification status.',
  },
  profile: {
    title: 'Provider profile',
    subtitle: 'Manage how customers see your business, trade specialty, and service areas.',
  },
  services: {
    title: 'Services & pricing',
    subtitle: 'Create and manage the services customers can book from you.',
  },
  availability: {
    title: 'Availability & hours',
    subtitle: 'Set your weekly working hours, booking preferences, and blocked dates.',
  },
  bookings: {
    title: 'Bookings & jobs',
    subtitle: 'Review new requests, update active job status, and track completed work.',
  },
  inbox: {
    title: 'Customer inbox',
    subtitle: 'Message customers directly about quotes, arrival times, and job details.',
  },
  tracking: {
    title: 'Journey tracking',
    subtitle: 'Share your live journey with customers while an active booking is in progress.',
  },
  notifications: {
    title: 'Notifications',
    subtitle: 'New booking requests, job status changes, and account alerts in one place.',
  },
  earnings: {
    title: 'Earnings & payouts',
    subtitle: 'Monitor available balance, escrow funds, and Mobile Money or bank payouts.',
  },
  reviews: {
    title: 'Customer reviews',
    subtitle: 'View your ratings breakdown and reply to customer feedback.',
  },
  verification: {
    title: 'Verification centre',
    subtitle: 'Submit your Ghana Card and trade documents to unlock verified bookings.',
  },
}

const COLLAPSE_STORAGE_KEY = 'hg_provider_sidebar_collapsed'

export default function ProviderShell({ basePath, portalLabel, entries, banner }) {
  const [desktopCollapsed, setDesktopCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [tabletExpanded, setTabletExpanded] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [query, setQuery] = useState('')

  const location = useLocation()
  const { user } = useAuth()

  const ordered = useMemo(() => navFromRegistry(entries), [entries])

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
      'Provider dashboard',
    subtitle: '',
  }

  const displayName =
    user?.displayName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.email ||
    'Provider'

  const pageTitle = isHome ? `Welcome back, ${displayName}` : meta.title

  const closeOverlays = () => {
    setDrawerOpen(false)
    setTabletExpanded(false)
  }

  useEffect(() => {
    if (!drawerOpen && !tabletExpanded) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeOverlays()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen, tabletExpanded])

  const handleToggleCollapse = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 992) {
      setTabletExpanded((prev) => !prev)
      return
    }
    setDesktopCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Ignore storage restrictions
      }
      return next
    })
  }

  const shellClasses = [
    'hg-provider-shell',
    desktopCollapsed ? 'is-collapsed' : '',
    tabletExpanded ? 'is-tablet-expanded' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={shellClasses}>
      <aside
        id="provider-sidebar"
        className={`hg-provider-sidebar${drawerOpen ? ' is-drawer-open' : ''}`}
      >
        <div className="hg-provider-sidebar-header">
          <NavLink
            to={navTarget(basePath, '')}
            className="hg-provider-sidebar-brand"
            onClick={closeOverlays}
          >
            <BrandMark size={34} />
            <span className="hg-provider-sidebar-wordmark">
              HandyGrid
              <span className="hg-provider-sidebar-sub">Provider Portal</span>
            </span>
          </NavLink>

          <button
            type="button"
            className="hg-provider-collapse-btn"
            onClick={handleToggleCollapse}
            aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name="chevron-left" className="hg-provider-collapse-chevron" />
          </button>

          {drawerOpen && (
            <button
              type="button"
              className="hg-provider-menu-btn ms-auto"
              onClick={closeOverlays}
              aria-label="Close navigation"
            >
              <Icon name="x-lg" />
            </button>
          )}
        </div>

        <div className="hg-provider-sidebar-scroll">
          <nav aria-label={`${portalLabel} navigation`}>
            {groups.map((group) => (
              <div className="hg-provider-nav-group" key={group.label}>
                <p className="hg-provider-nav-heading">{group.label}</p>
                <ul className="list-unstyled mb-0">
                  {group.items.map((entry) => (
                    <li key={entry.path || 'index'}>
                      <NavLink
                        to={navTarget(basePath, entry.path)}
                        end={entry.path === ''}
                        onClick={closeOverlays}
                        title={entry.nav.label}
                        aria-label={entry.nav.label}
                        className={({ isActive }) =>
                          `hg-provider-nav-link${isActive ? ' is-active' : ''}`
                        }
                      >
                        <Icon name={ICONS[entry.path] || 'circle'} />
                        <span className="hg-provider-nav-label">{entry.nav.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {groups.length === 0 && (
              <p className="text-secondary small px-2">No pages match “{query}”.</p>
            )}
          </nav>
        </div>
      </aside>

      <div className="hg-provider-main">
        <header className="hg-provider-topbar">
          <div className="hg-provider-topbar-left">
            <button
              type="button"
              className="hg-provider-menu-btn"
              aria-label="Open navigation"
              aria-controls="provider-sidebar"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((value) => !value)}
            >
              <Icon name={drawerOpen ? 'x-lg' : 'list'} />
            </button>

            <div className="hg-provider-topbar-search">
              <Icon name="search" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search provider pages…"
                aria-label="Search provider pages"
              />
            </div>
          </div>

          <div className="hg-provider-topbar-actions">
            <CommandPalette entries={entries} basePath={basePath} />
            <ThemeToggle />
            <AccountMenu currentBasePath={basePath} description="Service Provider" />
          </div>
        </header>

        <main id="main" tabIndex={-1} className="hg-provider-content">
          <EmailVerificationBanner />
          {banner && (
            <div className="hg-provider-body pt-3">{banner}</div>
          )}

          <div className="hg-provider-page-band">
            <div className="hg-provider-page-band-inner">
              <div>
                <h1 className="hg-provider-band-title">{pageTitle}</h1>
                {meta.subtitle && (
                  <p className="hg-provider-band-subtitle">{meta.subtitle}</p>
                )}
              </div>
              <NavLink
                to={navTarget(basePath, 'bookings')}
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-2"
              >
                <Icon name="calendar-check" />
                <span>View Bookings</span>
              </NavLink>
            </div>
          </div>

          <div className="hg-provider-body">
            <div key={location.pathname} className="hg-route-enter">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      {(drawerOpen || tabletExpanded) && (
        <button
          type="button"
          className="hg-provider-backdrop"
          aria-label="Close navigation"
          onClick={closeOverlays}
        />
      )}
    </div>
  )
}
