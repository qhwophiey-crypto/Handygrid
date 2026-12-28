import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { roleHome } from '../../features/auth/roles'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import CodeInput from '../../components/forms/CodeInput'
import SubmitButton from '../../components/forms/SubmitButton'

/**
 * Verification (flow 3): one screen, five purposes — REGISTRATION in v1's
 * entry points (register, and signed-in unverified users from the banner);
 * EMAIL/PHONE_CHANGE and PASSWORD_RESET reuse it later; the LOGIN challenge
 * branch stays modelled, not v1 UI. Channel EMAIL in v1; the screen is
 * channel-agnostic (it shows what the query says). The target (email)
 * arrives in location state — never in the URL (PII discipline, PR #3) —
 * so a direct guest visit gets an honest entry-point fallback (no deep
 * links in v1 — grill Q21); an authenticated REGISTRATION visit falls back
 * to the signed-in user's own email.
 *
 * 204: check draw → redirect by purpose (register never logged in, grill
 * Q5, so a guest REGISTRATION ends at login with a verified note; an
 * authenticated REGISTRATION reloads the user and lands on their role
 * home). 409 already-used:
 * designed dead-end. 410 expired: recovery is a resend. Wrong code: inline
 * + shake, cleared for retry. 429: the shared countdown.
 */

const PURPOSE_COPY = {
  REGISTRATION: {
    heading: 'Check your email',
    body: 'We sent a 6-digit code to verify your address. It expires in 10 minutes.',
    success: 'Email verified. Sign in and pick up your craft.',
  },
  EMAIL_CHANGE: {
    heading: 'Confirm your new email',
    body: 'We sent a 6-digit code to the new address. It expires in 10 minutes.',
    success: 'New email confirmed.',
  },
  PHONE_CHANGE: {
    heading: 'Confirm your new phone',
    body: 'We sent a 6-digit code to the new number. It expires in 10 minutes.',
    success: 'New phone confirmed.',
  },
  PASSWORD_RESET: {
    heading: 'Check your email',
    body: 'We sent a 6-digit code to finish resetting your password.',
    success: 'Code confirmed.',
  },
  LOGIN: {
    heading: 'Confirm it is you',
    body: 'We sent a sign-in code to your email. It expires in 10 minutes.',
    success: 'Confirmed.',
  },
}

const DEFAULT_COPY = {
  heading: 'Enter your code',
  body: 'We sent you a 6-digit code. It expires in 10 minutes.',
  success: 'Code confirmed.',
}

/** Mask the target for display: `ko***@example.com` / `+233•••56`. */
function maskTarget(target) {
  if (target.includes('@')) {
    const [name, domain] = target.split('@')
    const lead = name.slice(0, 2)
    return `${lead}${'•'.repeat(Math.max(1, name.length - 2))}@${domain}`
  }
  const digits = target.replace(/\D/g, '')
  if (digits.length < 4) return '•'.repeat(digits.length || 3)
  return `${digits.slice(0, 4)}${'•'.repeat(Math.max(2, digits.length - 6))}${digits.slice(-2)}`
}

/**
 * Where success lands, by purpose (flow 3: check animation → redirect).
 * An authenticated REGISTRATION user goes to their role home (the caller
 * reloads the user first); guests keep the verified-note login landing.
 */
function successRoute(purpose, authenticatedUser) {
  if (purpose === 'REGISTRATION') {
    return authenticatedUser ? roleHome(authenticatedUser) : '/auth/login?verified=1'
  }
  // EMAIL/PHONE_CHANGE land in the account area (later PRs); PASSWORD_RESET
  // is PR #6's flow. Until their pages exist, the safe public landing is
  // login — never a broken portal route.
  return '/auth/login'
}

export default function Verify() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { status, user, reloadUser } = useAuth()
  // Latest auth snapshot for the post-check-draw redirect: boot restore may
  // still settle between submit and the 900 ms timer firing.
  const authRef = useRef(null)
  useEffect(() => {
    authRef.current = { status, user, reloadUser }
  }, [status, user, reloadUser])

  const purpose = searchParams.get('purpose') ?? 'REGISTRATION'
  const [channel, setChannel] = useState(
    () => (searchParams.get('channel') ?? 'EMAIL').toUpperCase(),
  )
  const target =
    location.state?.email ??
    location.state?.identifier ??
    (purpose === 'REGISTRATION' && status === 'authenticated' && user?.email
      ? user.email
      : '')

  const copy = PURPOSE_COPY[purpose] ?? DEFAULT_COPY
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState(null)
  const [formError, setFormError] = useState(null)
  const [deadEnd, setDeadEnd] = useState(null)
  const [succeeded, setSucceeded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const cooldown = useAttemptCooldown()

  async function submitCode(value) {
    if (submitting || succeeded || deadEnd) return
    setSubmitting(true)
    setCodeError(null)
    setFormError(null)
    try {
      if (purpose === 'PHONE_CHANGE') {
        await authService.verifyPhone(target, value, purpose)
      } else {
        await authService.verifyEmail(target, value, purpose)
      }
      setSucceeded(true)
      // Check draw, then the purpose redirect (reduced motion keeps a short
      // calm pause — the global calm-fade rules apply). An authenticated
      // REGISTRATION success first reloads the user (so the banner clears
      // and roles are fresh), then lands on their role home.
      window.setTimeout(() => {
        void (async () => {
          const current = authRef.current
          const currentUser =
            current?.status === 'authenticated' ? current.user : null
          if (purpose === 'REGISTRATION' && currentUser) {
            try {
              await current.reloadUser()
            } catch {
              // Best-effort reload: the verified user still belongs home.
            }
          }
          navigate(successRoute(purpose, currentUser), { replace: true })
        })()
      }, 900)
    } catch (error) {
      if (error.status === 409) {
        setDeadEnd('already-used')
      } else if (error.status === 410) {
        setCodeError('That code expired. Send a new one below.')
      } else if (error.status === 422 && error.fieldErrors?.length > 0) {
        setCodeError(error.fieldErrors.map((e) => e.message).join(' '))
      } else if (error.status === 429) {
        setCodeError(null)
        cooldown.start(retryAfterSeconds(error))
      } else {
        setFormError(error.message)
      }
      if (error.status !== 429) setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend(channelOverride) {
    if (resending || cooldown.active || succeeded) return
    const resendChannel = channelOverride ?? channel
    setResending(true)
    setFormError(null)
    try {
      const { retryAfterSeconds: seconds } = await authService.resend({
        channel: resendChannel,
        purpose,
        target,
      })
      cooldown.start(seconds)
      setCodeError(
        resendChannel === 'SMS'
          ? 'New code sent. Check your texts.'
          : resendChannel === 'VOICE'
            ? 'We are calling you now. Listen for the code.'
            : 'New code sent. Check your inbox.',
      )
    } catch (error) {
      if (error.status === 429) {
        cooldown.start(retryAfterSeconds(error))
      } else {
        setFormError(error.message)
      }
    } finally {
      setResending(false)
    }
  }

  // Channel switch (Email/SMS): flips the delivery channel and immediately
  // sends a fresh code via the new channel (unless cooling down).
  function switchChannel(nextChannel) {
    if (nextChannel === channel || succeeded) return
    setChannel(nextChannel)
    if (!cooldown.active) handleResend(nextChannel)
  }

  // Direct visit without a target: v1 has no deep links (grill Q21) — the
  // honest entry-point fallback instead of a broken submit.
  if (!target) {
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
          {copy.heading}
        </h1>
        <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
          Open the verification screen from where you started. We cannot
          verify an address we do not have.
        </p>
        <Link to="/auth/login" className="btn btn-primary hg-submit">
          Go to sign in
        </Link>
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
        {copy.heading}
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        {copy.body}{' '}
        <span className="hg-numeric fw-semibold" data-testid="verify-target">
          {maskTarget(target)}
        </span>
      </p>

      {formError ? (
        <div className="alert alert-danger mb-3" role="alert">
          {formError}
        </div>
      ) : null}

      {deadEnd === 'already-used' ? (
        <div className="alert alert-info mb-3" role="status">
          This email is already verified. No new code is needed. Sign in and
          continue where you left off.{' '}
          <Link to="/auth/login">Sign in</Link>
        </div>
      ) : null}

      {cooldown.active ? (
        <div className="alert alert-warning mb-3" role="status">
          Too many attempts. Try again in{' '}
          <span className="hg-numeric">{cooldown.remaining}</span>{' '}
          {cooldown.remaining === 1 ? 'second.' : 'seconds.'}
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
          <p className="mt-3 mb-0 fw-semibold" data-testid="verify-success">
            {copy.success}
          </p>
        </div>
      ) : (
        !deadEnd && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (code.length === 6) submitCode(code)
            }}
            noValidate
          >
            <div
              className="d-flex align-items-center gap-2 mb-3 flex-wrap"
              role="group"
              aria-label="Code delivery channel"
            >
              <span className="small text-muted">Send my code via</span>
              <button
                type="button"
                className={`btn btn-sm ${
                  channel === 'EMAIL' ? 'btn-primary' : 'btn-outline-primary'
                }`}
                aria-pressed={channel === 'EMAIL'}
                onClick={() => switchChannel('EMAIL')}
                disabled={resending || succeeded}
              >
                Email
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  channel === 'SMS' ? 'btn-primary' : 'btn-outline-primary'
                }`}
                aria-pressed={channel === 'SMS'}
                onClick={() => switchChannel('SMS')}
                disabled={resending || succeeded}
              >
                Text (SMS)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  channel === 'VOICE' ? 'btn-primary' : 'btn-outline-primary'
                }`}
                aria-pressed={channel === 'VOICE'}
                onClick={() => switchChannel('VOICE')}
                disabled={resending || succeeded}
              >
                Voice call
              </button>
            </div>
            {channel === 'SMS' ? (
              <p className="small text-muted mb-3">
                We&apos;ll text the code to the phone number on your account.
              </p>
            ) : null}
            {channel === 'VOICE' ? (
              <p className="small text-muted mb-3">
                We&apos;ll call your phone and read the code aloud.
              </p>
            ) : null}
            <CodeInput
              value={code}
              onChange={setCode}
              onComplete={submitCode}
              error={codeError}
              success={succeeded}
              disabled={submitting || cooldown.active}
            />
            {codeError ? (
              <p className="hg-field-error text-center mt-2" role="alert">
                {codeError}
              </p>
            ) : null}

            <div className="d-grid gap-2 pt-4">
              <SubmitButton loading={submitting} disabled={cooldown.active}>
                {submitting ? 'Checking your code…' : 'Confirm'}
              </SubmitButton>
              <button
                type="button"
                className="btn btn-link hg-resend-link"
                onClick={() => handleResend()}
                disabled={resending || cooldown.active || succeeded}
              >
                {resending
                  ? 'Sending a new code…'
                  : cooldown.active
                    ? `Resend code in ${cooldown.remaining}s`
                    : 'Send a new code'}
              </button>
            </div>
          </form>
        )
      )}

      <div
        className="d-flex flex-column flex-sm-row justify-content-between gap-2 pt-3"
        style={{ color: 'var(--hg-fg-muted)' }}
      >
        <span>
          Wrong address?{' '}
          <Link to={purpose === 'REGISTRATION' ? '/auth/register' : '/auth/login'}>
            Use a different one
          </Link>
        </span>
        <span>
          Nothing arrived? Check your spam folder, or send a new code after the
          countdown.
        </span>
      </div>
    </div>
  )
}
