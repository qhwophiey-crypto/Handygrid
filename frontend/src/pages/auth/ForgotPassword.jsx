import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import SubmitButton from '../../components/forms/SubmitButton'

/**
 * Forgot password (flow 4): one email field, then the SAME neutral
 * confirmation whether or not the account exists (ui-spec §1: never confirm
 * or deny an address — no account enumeration). The copy is fixed client-side
 * so nothing in the response can leak; the 429 cooldown is per email
 * regardless of existence, and it arms from the server's Retry-After like
 * every other auth screen (Q-5).
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()

  /**
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return

    const errors = {}
    const trimmed = email.trim()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      errors.email = 'Enter the email address you registered with.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      await authService.forgotPassword(trimmed)
      setSubmitted(true)
    } catch (error) {
      if (error.status === 429) {
        setFormError(null)
        cooldown.start(retryAfterSeconds(error))
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  // The first invalid field takes focus once the errors have rendered (a
  // querySelector at handler time runs before the re-render and finds
  // nothing).
  useEffect(() => {
    if (fieldErrors.email) {
      document.getElementById('forgot-email')?.focus()
    }
  }, [fieldErrors.email])

  // The neutral confirmation is the whole point: identical for a known
  // address, an unknown one, and a typo — recovery copy, not a receipt.
  if (submitted) {
    return (
      <div className="hg-login-card mx-auto" style={{ maxWidth: '26rem' }}>
        <h1
          className="mb-1"
          style={{
            fontFamily: 'var(--hg-font-display)',
            fontSize: 'var(--hg-text-2xl)',
            letterSpacing: 'var(--hg-tracking-tight)',
          }}
        >
          Check your email
        </h1>
        <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
          If an account exists for{' '}
          <span className="fw-semibold" data-testid="forgot-address">
            {email}
          </span>
          , we sent a link to set a new password. The link expires soon and can
          be used once.
        </p>
        <p className="mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
          Nothing arrived? Check your spam folder, or{' '}
          <Link to="/auth/forgot-password" onClick={() => setSubmitted(false)}>
            try again
          </Link>{' '}
          after a moment. Still nothing? The address may not be registered —{' '}
          <Link to="/auth/register">create an account</Link> or{' '}
          <Link to="/auth/login">sign in</Link> instead.
        </p>
      </div>
    )
  }

  return (
    <div className="hg-login-card mx-auto" style={{ maxWidth: '26rem' }}>
      <h1
        className="mb-1"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Forgot your password?
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        Enter the email address you registered with and we will send a link to
        set a new password.
      </p>

      {formError ? (
        <div className="alert alert-danger mb-3" role="alert">
          {formError}
        </div>
      ) : null}

      {cooldown.active ? (
        <div className="alert alert-warning mb-3" role="status">
          Too many requests. Try again in{' '}
          <span className="hg-numeric">{cooldown.remaining}</span>{' '}
          {cooldown.remaining === 1 ? 'second.' : 'seconds.'}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <FloatingLabelField
          id="forgot-email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          disabled={cooldown.active}
        />

        <div className="d-grid gap-2 pt-4">
          <SubmitButton loading={submitting} disabled={cooldown.active}>
            {submitting ? 'Sending the link…' : 'Send reset link'}
          </SubmitButton>
          <Link to="/auth/login" className="btn btn-link hg-resend-link">
            Back to sign in
          </Link>
        </div>
      </form>
    </div>
  )
}
