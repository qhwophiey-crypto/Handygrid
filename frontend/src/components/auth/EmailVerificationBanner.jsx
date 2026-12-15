import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Icon from '../common/Icon'

/**
 * Email-verification reminder for signed-in users whose email is not yet
 * verified (login is allowed; restricted actions prompt here instead).
 * Renders nothing for verified or signed-out users. Dismissing hides it for
 * this mount only — local state, so it reappears on the next load.
 */
export default function EmailVerificationBanner() {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const [dismissed, setDismissed] = useState(false)

  if (dismissed || !user || user.emailVerifiedAt != null) return null
  // Real AuthProvider always sets status; tolerate test doubles that omit it.
  if (status && status !== 'authenticated') return null

  return (
    <div
      className="hg-email-verification-banner d-flex align-items-center gap-3 flex-wrap"
      aria-live="polite"
      style={{
        background: 'var(--hg-surface-raised)',
        border: '1px solid var(--hg-border)',
        borderLeft: '4px solid var(--hg-warning)',
        borderRadius: 'var(--hg-radius-md)',
        color: 'var(--hg-fg)',
        padding: 'var(--hg-space-3) var(--hg-space-4)',
        margin: 'var(--hg-space-3) var(--hg-space-4) var(--hg-space-4)',
      }}
    >
      <Icon name="envelope-exclamation" />
      <span className="flex-grow-1">
        Verify your email to book, pay and publish services.
      </span>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() =>
          navigate('/auth/verify?purpose=REGISTRATION&channel=EMAIL', {
            state: { email: user.email },
          })
        }
      >
        Verify email
      </button>
      <button
        type="button"
        className="btn btn-link btn-sm p-0"
        aria-label="Dismiss email verification reminder"
        onClick={() => setDismissed(true)}
        style={{ color: 'var(--hg-fg-muted)' }}
      >
        <Icon name="x-lg" />
      </button>
    </div>
  )
}
