/**
 * Customer dashboard registry (route map: append-only). Adding a page = appending one
 * entry here; nav (order-sorted) and the router both derive from it, and no
 * shared layout is ever edited. Orders are multiples of 10 — insert between
 * existing entries or continue after; `path: ''` is the portal home. Pure
 * data: `registryRoutes` (portals/registryRoutes.jsx) derives the router
 * children; each entry's `lazy` keeps its page its own chunk (grill Q28).
 */
/** @returns the frozen entry shape: { path, nav: { label, order } | null, lazy, children? } */
const entry = (path, label, order, lazy, children) =>
  label === null
    ? { path, nav: null, lazy, ...(children ? { children } : {}) }
    : { path, nav: { label, order }, lazy, ...(children ? { children } : {}) }

import { accountSurfaces } from '../pages/portal/customer/account/accountSurfaces'

export const portalEntries = [
  entry('', 'Discover', 10, () => import('../pages/portal/customer/DiscoverPage')),
  entry('bookings', 'Bookings', 20, () => import('../pages/portal/customer/BookingsPage')),
  entry('inbox', 'Inbox', 30, () => import('../pages/portal/customer/InboxPage')),
  entry('favourites', 'Favourites', 40, () => import('../pages/portal/customer/FavouritesPage')),
  entry('tracking', 'Tracking', 60, () => import('../pages/portal/customer/TrackingPage')),
  // The account area (PR #8): its surfaces are a sub-registry the slice
  // owns — routes nest under 'account', the sub-nav derives from the list.
  entry(
    'account',
    'Account',
    50,
    () => import('../pages/portal/customer/account/AccountPage'),
    accountSurfaces,
  ),
  // Route-only (route map: "nav seeds only the condensed list"): the
  // post-verification wizard is reachable from the completeness nudge, not
  // the sidebar.
  entry(
    'profile-setup',
    null,
    0,
    () => import('../pages/portal/customer/ProfileSetup'),
  ),
  // Route-only: Paystack hosted-checkout return landing page (/app/payments/callback).
  entry(
    'payments/callback',
    null,
    0,
    () => import('../pages/portal/customer/PaymentCallbackPage'),
  ),
]
