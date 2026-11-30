import PortalShell from './PortalShell'
import { portalEntries } from '../../routes/adminRoutes'

/**
 * Admin portal shell — its own lazy chunk (grill Q28). Guarded by the
 * ADMIN-or-SUPER_ADMIN role gate in the route map; SUPER_ADMIN's elevated
 * badge lives in the account menu.
 */
export default function AdminPortalLayout() {
  return (
    <PortalShell
      basePath="/admin"
      portalLabel="Admin console"
      entries={portalEntries}
    />
  )
}
