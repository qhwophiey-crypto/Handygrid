/**
 * Account-area sub-registry (route map: `/app/account` + details, security,
 * addresses, sessions, notifications). The account slice owns this file the
 * way the customer portal owns its registry: surfaces are added by
 * appending entries; the layout (AccountPage) renders its sub-nav from this
 * list and never the other way around. Same entry shape, same lazy rules.
 */
export const accountSurfaces = [
  { path: '', nav: { label: 'Overview', order: 10 }, lazy: () => import('./AccountHome') },
  { path: 'details', nav: { label: 'Details', order: 20 }, lazy: () => import('./DetailsPage') },
  { path: 'security', nav: { label: 'Security', order: 30 }, lazy: () => import('./SecurityPage') },
  { path: 'addresses', nav: { label: 'Addresses', order: 40 }, lazy: () => import('./AddressesPage') },
  { path: 'sessions', nav: { label: 'Sessions', order: 50 }, lazy: () => import('./SessionsPage') },
  { path: 'notifications', nav: { label: 'Notifications', order: 60 }, lazy: () => import('./NotificationsPage') },
]
