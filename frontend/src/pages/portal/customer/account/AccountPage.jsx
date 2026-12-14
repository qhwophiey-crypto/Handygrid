import { Outlet } from 'react-router'
import PortalNav from '../../../../components/portals/PortalNav'
import { accountSurfaces } from './accountSurfaces'

/**
 * The account area layout (PR #8): the portal shell renders around it; this
 * is the second-level chrome — its own registry-driven nav (the surfaces
 * list) beside the content. Sub-surfaces arrive as nested routes under
 * 'account' (registryRoutes recurses into entry.children), so deep links
 * and the fog-of-war patch both work exactly like portal pages.
 */
export default function AccountPage() {
  return (
    <div>
      <h1
        className="mb-3"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Account
      </h1>
      <div className="d-lg-flex gap-lg-4 align-items-lg-start">
        <PortalNav
          basePath="/app/account"
          portalLabel="Account surfaces"
          entries={accountSurfaces}
        />
        <div className="hg-portal-content flex-grow-1 min-w-0">
          {/* The sub-nav targets are registry entries, so the active state
              comes free (NavLink + aria-current). A SECTION, not a nested
              main: the portal shell already owns the page's one main
              landmark (axe landmark-one-main). */}
          <section id="account-surface-content" data-testid="account-surface" aria-label="Account">
            <Outlet />
          </section>
        </div>
      </div>
    </div>
  )
}
