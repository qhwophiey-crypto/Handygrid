import { Navigate, Outlet, RouterProvider, ScrollRestoration, createBrowserRouter, useLocation, useSearchParams } from 'react-router'
import { AuthProvider } from '../context/AuthContext'
import { ThemeProvider } from '../context/ThemeContext'
import { lazy } from 'react'
import AppLayout from '../layouts/AppLayout'
import AuthLayout from '../layouts/AuthLayout'
import ErrorPage from '../pages/ErrorPage'
import ErrorScreen from '../pages/errors/ErrorScreen'
import Foundation from '../pages/dev/Foundation'
import PublicHomePage from '../pages/public/PublicHomePage'
import PublicBrowsePage from '../pages/public/PublicBrowsePage'
import PublicServicePage from '../pages/public/PublicServicePage'
import HowItWorksPage from '../pages/public/HowItWorksPage'
import AboutPage from '../pages/public/AboutPage'
import ContactPage from '../pages/public/ContactPage'
import ForProvidersPage from '../pages/public/ForProvidersPage'
import TermsOfService from '../pages/legal/TermsOfService'
import PrivacyPolicy from '../pages/legal/PrivacyPolicy'
import { registryRoutes } from '../portals/registryRoutes'

/** Legacy /create-account redirect: intent=provider survives to the provider form. */
function LegacyCreateAccountRedirect() {
  const [searchParams] = useSearchParams()
  const to = searchParams.get('intent') === 'provider' ? '/auth/register/provider' : '/auth/register'
  return <Navigate to={to} replace />
}

function LegacyPaymentCallbackRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/app/payments/callback${search}`} replace />
}

// Portal shells are their own chunks (grill Q28): a customer never downloads
// provider or admin code, and each page inside a portal is lazy on top
// (react-router's native route.lazy, via the registries).
const CustomerPortalLayout = lazy(() => import('../layouts/portal/CustomerPortalLayout'))
const ProviderPortalLayout = lazy(() => import('../layouts/portal/ProviderPortalLayout'))
const AdminPortalLayout = lazy(() => import('../layouts/portal/AdminPortalLayout'))

/**
 * One guarded portal subtree (route map + grill Q28). The route ships with
 * its id, lazy shell, and an index child that loads its home page THROUGH
 * the registry (so the home page's import path lives only in the registry —
 * no duplication to drift). The remaining children arrive via
 * patchRoutesOnNavigation below: only this index config is eager.
 */
const portalRoute = (id, role, Shell, loadRegistry, Guard) => [
  {
    id,
    path: id,
    element: Guard ? (
      <Guard>
        <Shell />
      </Guard>
    ) : (
      <RequireRole role={role}>
        <Shell />
      </RequireRole>
    ),
    children: [
      {
        index: true,
        lazy: async () => {
          const { portalEntries } = await loadRegistry()
          const home = portalEntries.find((entry) => entry.path === '')
          return { Component: (await home.lazy()).default }
        },
      },
    ],
  },
]

/**
 * Portal route config arrives with the portal's own chunk (grill Q28's
 * budget, react-router's fog-of-war discovery): the first navigation into a
 * portal dynamic-imports its registry and patches the children in. Runs
 * once per portal per session; boot-time deep links are covered too (the
 * router runs discovery before the first render).
 */
const patchedPortals = new Set()
async function patchRoutesOnNavigation({ path, patch }) {
  const portal = ['/app', '/provider', '/admin'].find(
    (base) => path === base || path.startsWith(`${base}/`),
  )
  if (!portal || patchedPortals.has(portal)) return
  patchedPortals.add(portal)
  // Static literal imports per portal so Vite can analyze (and code-split)
  // them — a variable import() warns and may miss the production bundle.
  const registryLoaders = {
    '/app': () => import('./customerRoutes'),
    '/provider': () => import('./providerRoutes'),
    '/admin': () => import('./adminRoutes'),
  }
  const { portalEntries } = await registryLoaders[portal]()
  patch(portal.slice(1), registryRoutes(portalEntries))
}
import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import RegisterProvider from '../pages/auth/RegisterProvider'
import Status from '../pages/auth/Status'
import Verify from '../pages/auth/Verify'
import ForgotPassword from '../pages/auth/ForgotPassword'
import ResetPassword from '../pages/auth/ResetPassword'
import AdminLoginPage from '../pages/admin/AdminLoginPage'
import { AdminRequireAuth, GuestOnly, RequireRole } from './guards'

/**
 * Route registry (route map). One pathless root carries the AuthProvider so
 * every subtree — portal (AppLayout) and auth (AuthLayout) — shares a single
 * boot restore; cross-subtree navigation never re-runs it. Portal subtrees
 * are registry-driven (PR #7): children come from the append-only registries
 * and shells load as their own chunks.
 */
export const router = createBrowserRouter([
  {
    element: (
      <ThemeProvider>
        <AuthProvider>
          <Outlet />
          {/* Standard SPA scroll behaviour: PUSH/REPLACE land at the top,
              POP (back/forward) restores the previous position. Without
              this, a tap deep in a long page (e.g. a footer link) opens
              the next page mid-scroll and looks like nothing changed. */}
          <ScrollRestoration />
        </AuthProvider>
      </ThemeProvider>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        path: '/',
        element: <AppLayout />,
        children: [
          { index: true, element: <PublicHomePage /> },
          { path: 'dev/foundation', element: <Foundation /> },
          { path: 'services', element: <PublicBrowsePage /> },
          { path: 'services/:slug', element: <PublicServicePage /> },
          { path: 'how-it-works', element: <HowItWorksPage /> },
          { path: 'about', element: <AboutPage /> },
          { path: 'contact', element: <ContactPage /> },
          { path: 'for-providers', element: <ForProvidersPage /> },
          // Dedicated admin sign in. Declared ahead of the admin portal so
          // /admin/login never resolves through the portal registry. The
          // AppLayout already renders /admin paths without public chrome,
          // and the page adds its own minimal layout.
          { path: 'admin/login', element: <AdminLoginPage /> },
          // Legacy ABK auth URLs (bookmarks, old emails, siteConfig links):
          // redirect into the real auth pages instead of the 404 screen.
          // The provider intent survives on /create-account?intent=provider.
          {
            path: 'sign-in',
            element: <Navigate to="/auth/login" replace />,
          },
          {
            path: 'create-account',
            element: <LegacyCreateAccountRedirect />,
          },
          ...portalRoute(
            'app',
            'CUSTOMER',
            CustomerPortalLayout,
            () => import('./customerRoutes'),
          ),
          ...portalRoute(
            'provider',
            'PROVIDER',
            ProviderPortalLayout,
            () => import('./providerRoutes'),
          ),
          ...portalRoute(
            'admin',
            null,
            AdminPortalLayout,
            () => import('./adminRoutes'),
            AdminRequireAuth,
          ),
          // Unknown UI paths land on the designed Not Found screen.
          { path: '*', element: <Navigate to="/404" replace /> },
        ],
      },
      {
        path: '/auth',
        element: <AuthLayout />,
        children: [
          {
            path: 'login',
            element: (
              <GuestOnly>
                <Login />
              </GuestOnly>
            ),
          },
          {
            path: 'register',
            element: (
              <GuestOnly>
                <Register />
              </GuestOnly>
            ),
          },
          {
            path: 'register/provider',
            element: (
              <GuestOnly>
                <RegisterProvider />
              </GuestOnly>
            ),
          },
          {
            // No GuestOnly: signed-in unverified users reach this screen
            // from the verification banner (Verify handles both states and
            // sends authenticated REGISTRATION successes to their role home).
            path: 'verify',
            element: <Verify />,
          },
          {
            path: 'forgot-password',
            element: (
              <GuestOnly>
                <ForgotPassword />
              </GuestOnly>
            ),
          },
          {
            path: 'reset-password',
            element: (
              <GuestOnly>
                <ResetPassword />
              </GuestOnly>
            ),
          },
          { path: 'status/:state', element: <Status /> },
        ],
      },
      // Backwards-compatible alias so Paystack callback URLs configured with
      // /customer/payments/callback redirect to /app/payments/callback with ?reference= intact.
      { path: '/customer/payments/callback', element: <LegacyPaymentCallbackRedirect /> },
      // Designed error screens, public and directly addressable.
      { path: '/401', element: <ErrorScreen status={401} /> },
      { path: '/403', element: <ErrorScreen status={403} /> },
      { path: '/404', element: <ErrorScreen status={404} /> },
      // Legal pages the register consent links to.
      { path: '/terms', element: <TermsOfService /> },
      { path: '/privacy', element: <PrivacyPolicy /> },
    ],
  },
], {
  // Registry-driven portal children arrive with the portal's chunk (see
  // patchRoutesOnNavigation above); the eager config stays auth + boot only.
  patchRoutesOnNavigation,
})

export function AppRoutes() {
  return <RouterProvider router={router} />
}
