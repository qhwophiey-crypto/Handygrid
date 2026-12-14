import AdminShell from './AdminShell'
import { portalEntries } from '../../routes/adminRoutes'
// Administration Portal styles (shell, panels, KPI grid, queues, tabs, audit log).
import '../../styles/admin.css'

/**
 * Admin portal shell — its own lazy chunk (grill Q28). Guarded by the
 * ADMIN role gate in the route map; one admin role carries every privilege.
 */
export default function AdminPortalLayout() {
  return (
    <AdminShell
      basePath="/admin"
      portalLabel="Admin console"
      entries={portalEntries}
    />
  )
}
