/**
 * Admin console registry (route map: append-only). Adding a page = appending one
 * entry here; nav (order-sorted) and the router both derive from it, and no
 * shared layout is ever edited. Orders are multiples of 10 — insert between
 * existing entries or continue after; `path: ''` is the portal home. Pure
 * data: `registryRoutes` (portals/registryRoutes.jsx) derives the router
 * children; each entry's `lazy` keeps its page its own chunk (grill Q28).
 */
/** @returns the frozen entry shape: { path, nav: { label, order }, lazy } */
const entry = (path, label, order, lazy) => ({ path, nav: { label, order }, lazy })

export const portalEntries = [
  entry('', 'Overview', 10, () => import('../pages/portal/admin/OverviewPage')),
  entry('users', 'Users', 20, () => import('../pages/portal/admin/UsersPage')),
  entry('verification-queue', 'Verification queue', 30, () => import('../pages/portal/admin/VerificationQueuePage')),
  entry('moderation', 'Moderation', 40, () => import('../pages/portal/admin/ModerationPage')),
  entry('reports', 'Reports', 50, () => import('../pages/portal/admin/ReportsPage')),
  entry('settings', 'Settings', 60, () => import('../pages/portal/admin/SettingsPage')),
]
