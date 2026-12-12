import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { authService } from '../../services/authService'
import { clearToken } from '../../features/auth/tokenStore'
import { evaluatePassword } from '../../features/auth/passwordRules'
import PasswordField from '../../components/forms/PasswordField'
import PasswordChecklist from '../../components/forms/PasswordChecklist'
import SubmitButton from '../../components/forms/SubmitButton'

/**
 * Reset password (flow 4): the emailed token arrives in the URL — it is read
 * ONCE on mount, then removed from the address bar and history via
 * history.replaceState (react-router's replace navigation), so it never
 * lingers to be leaked or re-used. The route also pins
 * `Referrer-Policy: no-referrer` via the document meta while mounted, so the
 * tokenised URL can never travel as a referrer to any third-party resource.
 * Validity is the server's call at submit: 204 → check draw → the login gate
 * (other sessions are revoked per the API — the local token is dropped too);
 * 410 invalid/expired/used → the recovery path, a fresh link.
 */

export default function ResetPassword() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // Read the token once, before anything can strip it from the URL.
  const [token] = useState(() => searchParams.get('token') ?? '')

  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [deadEnd, setDeadEnd] = useState(null)
  const [succeeded, setSucceeded] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Strip the token from the address bar and the history entry (flow 4):
  // navigate(..., { replace: true }) is history.replaceState under the hood,
  // and keeps the router's location in sync with the URL. Runs once — after
  // the strip the guard finds no token and goes quiet, so there is no loop.
  useEffect(() => {
    if (searchParams.has('token')) {
      navigate(location.pathname, { replace: true })
    }
  }, [searchParams, navigate, location.pathname])

  // Pin no-referrer for the whole mounted lifetime of this route (flow 4):
  // the tokenised URL must never leak as a referrer. Mounted once, restored
  // exactly on unmount.
  useEffect(() => {
    const meta =
      document.querySelector('meta[name="referrer"]') ??
      document.createElement('meta')
    const created = meta.getAttribute('name') === null
    const previous = meta.getAttribute('content')
    meta.setAttribute('name', 'referrer')
    meta.setAttribute('content', 'no-referrer')
    if (created) document.head.appendChild(meta)
    return () => {
      if (created) {
        meta.remove()
      } else if (previous !== null) {
        meta.setAttribute('content', previous)
      }
    }
  }, [])

  const rules = evaluatePassword(password)

  /**
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || succeeded) return

    const errors = {}
    if (!password) {
      errors.password = 'Enter a new password.'
    } else if (!rules.every((rule) => rule.met)) {
      errors.password = 'Meet every password rule below before continuing.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      event.currentTarget.querySelector('.is-invalid')?.focus()
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      await authService.resetPassword(token, password)
      setSucceeded(true)
      // Other sessions are revoked per the API (A-4): drop the local one
      // too, so no stale token outlives this route.
      clearToken()
      window.setTimeout(() => {
        navigate('/auth/login?reset=1', { replace: true })
      }, 900)
    } catch (error) {
      if (error.status === 410) {
        setDeadEnd(error.code === 'RESET_TOKEN_EXPIRED' ? 'expired' : 'invalid')
      } else if (error.status === 422 && error.fieldErrors?.length > 0) {
        // The server is authoritative on composition (Q-8): its field
        // error lands inline, under the field.
        setFieldErrors({ password: error.fieldErrors.map((e) => e.message).join(' ') })
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  // A missing token is the same dead-end as a dead one (flow 4): the
  // recovery path, never a broken form.
  const atDeadEnd = Boolean(deadEnd) || !token
  const heading = (
    <h1
      className="mb-1"
      style={{
        fontFamily: 'var(--hg-font-display)',
        fontSize: 'var(--hg-text-2xl)',
        letterSpacing: 'var(--hg-tracking-tight)',
      }}
    >
      {atDeadEnd ? 'That link is no good' : succeeded ? 'Password reset' : 'Set a new password'}
    </h1>
  )

  // The first invalid field takes focus once the errors have actually
  // rendered (a querySelector at handler time finds nothing yet).
  useEffect(() => {
    if (fieldErrors.password) {
      document.getElementById('reset-password')?.focus()
    }
  }, [fieldErrors.password])

  // No token at all (direct visit) or a dead one (410): the recovery path is
  // a fresh link — designed dead-ends, never a broken form.
  if (atDeadEnd) {
    return (
      <div className="hg-login-card mx-auto" style={{ maxWidth: '26rem' }}>
        {heading}
        <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
          {deadEnd === 'expired'
            ? 'This link expired. Reset links are short-lived — request a fresh one.'
            : 'This link is invalid or was already used. Each link works once — request a fresh one.'}
        </p>
        <div className="d-grid gap-2">
          <Link to="/auth/forgot-password" className="btn btn-primary hg-submit">
            Request a new link
          </Link>
          <Link to="/auth/login" className="btn btn-link hg-resend-link">
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="hg-login-card mx-auto" style={{ maxWidth: '26rem' }}>
      {heading}
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        {succeeded
          ? 'Your new password is set and other sessions were signed out.'
          : 'Choose a new password for your account. Your other sessions will be signed out once it is set.'}
      </p>

      {formError ? (
        <div className="alert alert-danger mb-3" role="alert">
          {formError}
        </div>
      ) : null}

      {succeeded ? (
        <div className="text-center py-4" role="status">
          <svg
            className="hg-check-draw"
            viewBox="0 0 48 48"
            width="64"
            height="64"
            aria-hidden="true"
          >
            <circle className="hg-check-circle" cx="24" cy="24" r="21" />
            <path className="hg-check-mark" d="M14 25l7 7 13-15" />
          </svg>
          <p className="mt-3 mb-0 fw-semibold" data-testid="reset-success">
            Password set — sign in with the new one.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <PasswordField
            id="reset-password"
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
          />
          <PasswordChecklist rules={rules} />

          <div className="d-grid gap-2 pt-4">
            <SubmitButton loading={submitting}>
              {submitting ? 'Setting your new password…' : 'Set new password'}
            </SubmitButton>
            <Link to="/auth/login" className="btn btn-link hg-resend-link">
              Back to sign in
            </Link>
          </div>
        </form>
      )}
    </div>
  )
}
