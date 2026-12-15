import { Outlet, useLocation } from 'react-router'
import PortalNav from '../../components/portals/PortalNav'
import AccountMenu from '../../components/portals/AccountMenu'
import CommandPalette from '../../components/CommandPalette'
import EmailVerificationBanner from '../../components/auth/EmailVerificationBanner'

/**
 * Shared portal chrome (ui-spec §2 shells): banner (if any) → nav → content
 * → account menu. The three portal layouts are thin wrappers over this; the
 * nav and the routes both come from the portal's registry, so pages are
 * added by appending registry entries — never by editing this file.
 *
 * Wrappers pass the banner as a node so the customer shell ships none
 * without a conditional here.
 *
 * @param {object} props
 * @param {string} props.basePath Portal base path, e.g. '/provider'.
 * @param {string} props.portalLabel Accessible landmark + heading label.
 * @param {{ path: string, nav: { label: string, order: number } }[]} props.entries
 *   The portal registry.
 * @param {React.ReactNode} [props.banner] Optional status banner above nav.
 * @returns {JSX.Element}
 */
export default function PortalShell({ basePath, portalLabel, entries, banner }) {
  const location = useLocation()
  return (
    <div className="hg-portal-shell">
      <EmailVerificationBanner />
      {banner}
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <CommandPalette entries={entries} basePath={basePath} />
        <AccountMenu currentBasePath={basePath} />
      </div>
      <div className="d-lg-flex gap-lg-4 align-items-lg-start">
        <PortalNav basePath={basePath} portalLabel={portalLabel} entries={entries} />
        <main id="main" tabIndex={-1} className="hg-portal-content flex-grow-1 min-w-0">
          <div key={location.pathname} className="hg-route-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
