import AdminShell from './AdminShell'
import { AdminAuthProvider } from '../../context/AdminAuthContext'
import { portalEntries } from '../../routes/adminRoutes'
// Administration Portal styles (shell, panels, KPI grid, queues, tabs, audit log).
import '../../styles/admin.css'

/**
 * Admin portal shell — its own lazy chunk (grill Q28). Guarded by the
 * dedicated admin token guard in the route map, and wrapped in the admin
 * auth provider so the shell and admin pages read the administrator
 * profile and sign out through the admin session, never the customer one.
 */
export default function AdminPortalLayout() {
  return (
    <AdminAuthProvider>
      <AdminShell
        basePath="/admin"
        portalLabel="Admin console"
        entries={portalEntries}
      />
    </AdminAuthProvider>
  )
}
