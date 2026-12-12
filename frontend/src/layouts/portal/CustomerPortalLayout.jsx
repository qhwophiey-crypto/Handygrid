import PortalShell from './PortalShell'
import { portalEntries } from '../../routes/customerRoutes'

/**
 * Customer portal shell — its own lazy chunk (grill Q28: customers never
 * download provider or admin code). Nav + routes derive from the customer
 * registry; no banner for customers.
 */
export default function CustomerPortalLayout() {
  return (
    <PortalShell
      basePath="/app"
      portalLabel="Customer dashboard"
      entries={portalEntries}
    />
  )
}
