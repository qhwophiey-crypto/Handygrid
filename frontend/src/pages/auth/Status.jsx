import { Link, useParams } from 'react-router'
import { brand } from '../../app/brand'

/**
 * Account-status screens (route map: `/auth/status/:state` — designed
 * explanation screens, ui-spec §2 "Status screens": plain-language status →
 * what it means → the one next action). Reached when login returns a blocked
 * account state; PENDING users normally route to verification directly.
 */

const SUPPORT_EMAIL = `support@${brand.name.toLowerCase().replace(/\s+/g, '')}.gh`

/**
 * @typedef {object} StatusScreenConfig
 * @property {string} title Plain-language status.
 * @property {string} body What it means for the user.
 * @property {{ to: string, label: string }} primary The one next action.
 */

/** @type {Record<'pending' | 'suspended' | 'banned' | 'deactivated', StatusScreenConfig>} */
const STATUS_SCREENS = Object.freeze({
  pending: {
    title: 'One more step to go. Verify your email.',
    body: 'Your account is waiting for you to confirm your email address. It only takes a minute.',
    primary: { to: '/auth/verify?purpose=REGISTRATION', label: 'Continue to verification' },
  },
  suspended: {
    title: 'Your account is paused',
    body: 'We paused this account to keep the grid safe for everyone. If you think this is a mistake, contact support and we will take a look.',
    primary: { to: `mailto:${SUPPORT_EMAIL}`, label: 'Contact support' },
  },
  banned: {
    title: 'This account is closed',
    body: 'We closed this account because it broke our community rules. If you believe this is an error, contact support.',
    primary: { to: `mailto:${SUPPORT_EMAIL}`, label: 'Contact support' },
  },
  deactivated: {
    title: 'This account is switched off',
    body: 'This account was deactivated. To use Handy Grid again, contact support and we will help you switch it back on.',
    primary: { to: `mailto:${SUPPORT_EMAIL}`, label: 'Contact support' },
  },
})

export default function Status() {
  const { state } = useParams()
  const config = STATUS_SCREENS[state]

  if (!config) {
    // Unknown state: this is a 404, not a status we know how to explain.
    return (
      <div className="text-center py-5">
        <h1
          className="mb-3"
          style={{
            fontFamily: 'var(--hg-font-display)',
            fontSize: 'var(--hg-text-2xl)',
          }}
        >
          We could not find that page
        </h1>
        <p style={{ color: 'var(--hg-fg-muted)' }} className="mb-4">
          There is no account screen called “{state}”.
        </p>
        <Link to="/auth/login" className="btn btn-primary hg-submit">
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto text-center py-4" style={{ maxWidth: '32rem' }}>
      <h1
        className="mb-3"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        {config.title}
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        {config.body}
      </p>
      <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
        {config.primary.to.startsWith('mailto:') ? (
          <a href={config.primary.to} className="btn btn-primary hg-submit">
            {config.primary.label}
          </a>
        ) : (
          <Link to={config.primary.to} className="btn btn-primary hg-submit">
            {config.primary.label}
          </Link>
        )}
        <Link to="/auth/login" className="btn btn-outline-primary hg-submit" style={{ color: 'var(--hg-fg)' }}>
          Back to sign in
        </Link>
      </div>
    </div>
  )
}
