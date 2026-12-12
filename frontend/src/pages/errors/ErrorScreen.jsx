import { Link } from 'react-router'
import BrandMark from '../../components/BrandMark'
import { brand } from '../../app/brand'

/**
 * Designed 401/403/404/500 screens (ui-spec §3 Permission state, route-map
 * "Error pages"). Plain language first, one primary recovery action. No
 * `useAuth` here: the router error boundary renders outside the AuthProvider
 * tree, and these pages are public.
 *
 * @typedef {401 | 403 | 404 | 500} ErrorStatus
 *
 * @typedef {object} ErrorScreenConfig
 * @property {string} title Plain-language status.
 * @property {string} body What happened + what to do next.
 * @property {{ to: string, label: string }} primary The one main action.
 * @property {{ to: string, label: string }} [secondary]
 */

/** @type {Record<ErrorStatus, ErrorScreenConfig>} */
const SCREENS = Object.freeze({
  401: {
    title: 'Your session has ended',
    body: 'Sign in again to pick up right where you left off.',
    primary: { to: '/auth/login', label: 'Sign in' },
    secondary: { to: '/', label: 'Go to the home page' },
  },
  403: {
    title: 'You do not have access to that area',
    body: 'That area needs an account with a different role. Head back, or sign in with the right account.',
    primary: { to: '/', label: 'Go to the home page' },
    secondary: { to: '/auth/login', label: 'Sign in with another account' },
  },
  404: {
    title: 'We could not find that page',
    body: 'The link may be old, or the page may have moved.',
    primary: { to: '/', label: 'Go to the home page' },
    secondary: { to: '/auth/login', label: 'Sign in' },
  },
  500: {
    title: 'Something went wrong',
    body: 'The server had a problem with that request. Trying again usually fixes it.',
    primary: { to: '/', label: 'Go to the home page' },
  },
})

/**
 * @param {object} props
 * @param {ErrorStatus} props.status
 * @returns {JSX.Element}
 */
export default function ErrorScreen({ status }) {
  const config = SCREENS[status] ?? SCREENS[500]

  return (
    <main id="main" tabIndex={-1}>
    <div
      className="hg-error-screen d-flex flex-column align-items-center justify-content-center text-center gap-3 px-3 py-5"
      data-testid={`hg-error-${status}`}
    >
      <Link to="/" className="text-decoration-none" aria-label={`${brand.name} home`}>
        <BrandMark size={40} />
      </Link>
      <p
        className="hg-error-code mb-0 hg-numeric"
        aria-hidden="true"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-3xl)',
          color: 'var(--hg-accent-text)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        {status}
      </p>
      <div style={{ maxWidth: '38ch' }}>
        <h1
          className="mb-2"
          style={{
            fontFamily: 'var(--hg-font-display)',
            fontSize: 'var(--hg-text-2xl)',
            letterSpacing: 'var(--hg-tracking-tight)',
          }}
        >
          {config.title}
        </h1>
        <p className="mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
          {config.body}
        </p>
      </div>
      <div className="d-flex flex-wrap justify-content-center gap-2 pt-2">
        <Link to={config.primary.to} className="btn btn-primary hg-submit">
          {config.primary.label}
        </Link>
        {config.secondary ? (
          <Link
            to={config.secondary.to}
            className="btn btn-outline-primary hg-submit"
            style={{ color: 'var(--hg-fg)' }}
          >
            {config.secondary.label}
          </Link>
        ) : null}
      </div>
    </div>
    </main>
  )
}
