/**
 * Provider dashboard registry (route map: append-only). Adding a page = appending one
 * entry here; nav (order-sorted) and the router both derive from it, and no
 * shared layout is ever edited. Orders are multiples of 10 — insert between
 * existing entries or continue after; `path: ''` is the portal home. Pure
 * data: `registryRoutes` (portals/registryRoutes.jsx) derives the router
 * children; each entry's `lazy` keeps its page its own chunk (grill Q28).
 */
/** @returns the frozen entry shape: { path, nav: { label, order }, lazy } */
const entry = (path, label, order, lazy) => ({ path, nav: { label, order }, lazy })

export const portalEntries = [
  entry('', 'Overview', 10, () => import('../pages/portal/provider/OverviewPage')),
  entry('profile', 'Profile', 20, () => import('../pages/portal/provider/ProfilePage')),
  entry('services', 'Services', 30, () => import('../pages/portal/provider/ServicesPage')),
  entry('availability', 'Availability', 40, () => import('../pages/portal/provider/AvailabilityPage')),
  entry('bookings', 'Bookings', 50, () => import('../pages/portal/provider/BookingsPage')),
  entry('inbox', 'Inbox', 60, () => import('../pages/portal/provider/InboxPage')),
  entry('earnings', 'Earnings', 70, () => import('../pages/portal/provider/EarningsPage')),
  entry('reviews', 'Reviews', 80, () => import('../pages/portal/provider/ReviewsPage')),
  entry('verification', 'Verification', 90, () => import('../pages/portal/provider/VerificationPage')),
  entry('tracking', 'Tracking', 100, () => import('../pages/portal/provider/TrackingPage')),
  entry('notifications', 'Notifications', 110, () => import('../pages/portal/provider/NotificationsPage')),
]
