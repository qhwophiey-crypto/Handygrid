/**
 * Admin console registry (route map: append-only). Adding a page = appending one
 * entry here; nav (order-sorted) and the router both derive from it, and no
 * shared layout is ever edited. Orders are multiples of 10 — insert between
 * existing entries or continue after; `path: ''` is the portal home. Pure
 * data: `registryRoutes` (portals/registryRoutes.jsx) derives the router
 * children; each entry's `lazy` keeps its page its own chunk (grill Q28).
 *
 * Owner: Member 5 (Admin Dashboard) — the Administration Portal MVP modules.
 * Paths match the original admin route map (/admin/<path>).
 */
/** @returns the frozen entry shape: { path, nav: { label, order }, lazy } */
const entry = (path, label, order, lazy) => ({ path, nav: { label, order }, lazy })

export const portalEntries = [
  entry('', 'Dashboard', 10, () => import('../pages/admin/AdminDashboardPage')),
  entry('customers', 'Customers', 20, () => import('../pages/admin/UserManagementPage')),
  entry('providers', 'Providers', 30, () => import('../pages/admin/ProviderDirectoryPage')),
  entry('verification', 'Verification queue', 40, () => import('../pages/admin/VerificationQueuePage')),
  entry('bookings', 'Bookings', 50, () => import('../pages/admin/BookingManagementPage')),
  entry('categories', 'Categories & services', 60, () => import('../pages/admin/CategoryManagementPage')),
  entry('transactions', 'Transactions', 70, () => import('../pages/admin/FinancialMonitorPage')),
  entry('disputes', 'Disputes', 80, () => import('../pages/admin/DisputeResolutionPage')),
  entry('reviews', 'Reviews & ratings', 90, () => import('../pages/admin/ReviewModerationPage')),
  entry('profile', 'Profile', 100, () => import('../pages/admin/AdminProfilePage')),
  entry('admins', 'Admins', 110, () => import('../pages/admin/AdminProfilesPage')),
]
