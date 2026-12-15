import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import {
  loginIntentFromReturnTo,
  resolveLoginTarget,
} from '../../features/auth/roles'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import { normaliseGhPhone } from '../../features/auth/phone'
import { sanitiseReturnTo } from '../../routes/guards'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import PasswordField from '../../components/forms/PasswordField'
import SubmitButton from '../../components/forms/SubmitButton'
import AuthIntentSegmentedControl from './AuthIntentSegmentedControl'

/**
 * Login screen (flow 2, ui-spec §2): one identifier field (email or Ghana
 * 0-phone, normalised to E.164 via libphonenumber-js), password with Caps
 * Lock hint, neutral wrong-credentials copy (never reveals which part
 * failed), live Retry-After countdown on 429 (ui-spec §3 + authLimits), and
 * account-status routing on success (ACTIVE -> returnTo/role home, PENDING
 * -> verification, blocked -> status screen). The 202 challenge branch is
 * modelled (grill Q20): clear message, no session, no v1 code entry.
 */

const GENERIC_LOGIN_ERROR =
  'We could not verify those details. Check them and try again.'
const CHALLENGE_COPY = {
  EMAIL: 'We sent a sign-in code to your email. Code entry arrives with our verification update.',
  SMS: 'We sent a sign-in code to your phone. Code entry arrives with our verification update.',
}

/**
 * Email stays lower-cased; phone runs through the shared Ghana normaliser
 * (features/auth/phone.js) and falls back to the raw digits for the server
 * to judge.
 * @param {string} value
 * @returns {string}
 */
function normaliseIdentifier(value) {
  const trimmed = value.trim()
  if (trimmed.includes('@')) return trimmed.toLowerCase()
  return normaliseGhPhone(trimmed) ?? trimmed.replace(/[\s()-]/g, '')
}

export default function Login() {
  const { login, sessionEnded } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  // Sign-in intent (the Customer/Provider segmented control at the top of
  // the form): preselected from the sanitised returnTo — a /provider deep
  // link preselects Provider, /app preselects Customer, else Customer. The
  // selection only ever chooses between the two portals the user actually
  // holds a role for (resolveLoginTarget); no destination hint is shown.
  const sanitisedReturnTo = sanitiseReturnTo(searchParams.get('returnTo'))
  const [intent, setIntent] = useState(() =>
    loginIntentFromReturnTo(sanitisedReturnTo),
  )
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [challenge, setChallenge] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()
  const errorAlertRef = useRef(null)

  // Neutral session-ended note (flows 2 and 5): after a local sign-out
  // (?reason=signed-out) OR a forced logout in this tab (remote-tab logout /
  // expired refresh — sessionEnded). A fresh visitor sees nothing.
  const showSignedOutNote =
    (searchParams.get('reason') === 'signed-out' || sessionEnded) && !challenge

  // After a fresh verification (PR #5): the verify flow lands here with
  // ?verified=1 — one calm line, then sign in.
  const justVerified = searchParams.get('verified') === '1'

  // After a reset (PR #6): the reset flow lands here with ?reset=1; other
  // sessions were revoked, so this sign-in is the first with the new one.
  const justReset = searchParams.get('reset') === '1'

  // Focus the form-level error once it has actually rendered (ui-spec §3:
  // the error summary takes focus on failed submit). Field validation
  // instead moves focus to the first invalid field, again after render.
  useEffect(() => {
    if (formError) errorAlertRef.current?.focus()
  }, [formError])

  useEffect(() => {
    if (fieldErrors.identifier) {
      document.getElementById('login-identifier')?.focus()
    } else if (fieldErrors.password) {
      document.getElementById('login-password')?.focus()
    }
  }, [fieldErrors.identifier, fieldErrors.password])

  /**
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return

    const errors = {}
    if (!identifier.trim()) {
      errors.identifier = 'Enter your email address or phone number.'
    }
    if (!password) {
      errors.password = 'Enter your password.'
    }
    setFieldErrors(errors)
    setChallenge(null)
    if (Object.keys(errors).length > 0) {
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      const result = await login(normaliseIdentifier(identifier), password)

      if (result.challenged) {
        setChallenge(CHALLENGE_COPY[result.channel] ?? CHALLENGE_COPY.EMAIL)
        return
      }

      const user = result.user
      if (user.accountStatus === 'ACTIVE') {
        // Sanitised returnTo wins; else the intent portal when the user
        // holds that role; else their role home (resolveLoginTarget).
        const target = resolveLoginTarget(user, intent, sanitisedReturnTo)
        navigate(target, { replace: true })
      } else {
        navigate(`/auth/status/${user.accountStatus.toLowerCase()}`, { replace: true })
      }
    } catch (error) {
      if (error.status === 429) {
        // The countdown box below the fields is the whole message — no
        // duplicate alert above the form.
        setFormError(null)
        cooldown.start(retryAfterSeconds(error))
      } else if (error.status === 403 && error.code === 'ACCOUNT_PENDING') {
        // PENDING accounts are blocked at login with no session (Q-6): the
        // gate is verification. The identifier travels in location state —
        // never the URL (PII discipline, PR #3 note).
        navigate('/auth/verify?purpose=REGISTRATION&channel=EMAIL', {
          replace: true,
          state: { identifier },
        })
      } else if (error.status === 401) {
        // Neutral copy: never reveals which part was wrong (no account
        // enumeration). The normalised message is session-flavoured; login
        // owns its own copy.
        setFormError(GENERIC_LOGIN_ERROR)
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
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
        Welcome back
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        Sign in to check your bookings and messages.
      </p>

      {justVerified ? (
        <div className="alert alert-success mb-3" role="status">
          Your email is verified. Sign in to continue.
        </div>
      ) : null}

      {justReset ? (
        <div className="alert alert-success mb-3" role="status">
          Your password was reset and other sessions were signed out. Sign in
          with your new password.
        </div>
      ) : null}

      {showSignedOutNote ? (
        <div className="alert alert-info mb-3" role="status">
          You have been signed out.
        </div>
      ) : null}

      {challenge ? (
        <div className="alert alert-info mb-3" role="status">
          {challenge}
        </div>
      ) : null}

      {formError ? (
        <div
          ref={errorAlertRef}
          className="alert alert-danger mb-3"
          role="alert"
          tabIndex={-1}
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="hg-auth-stagger hg-form-stack">
        <div className="hg-auth-enter">
          <AuthIntentSegmentedControl
            value={intent}
            onChange={setIntent}
            ariaLabel="I am signing in as"
            disabled={submitting || cooldown.active}
          />
        </div>
        <div className="hg-auth-enter">
          <FloatingLabelField
            id="login-identifier"
            label="Email or phone number"
            name="identifier"
            type="text"
            autoComplete="username"
            inputMode="email"
            hint="You can sign in with your email address or your Ghana phone number."
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            error={fieldErrors.identifier}
            disabled={cooldown.active}
          />
        </div>
        <div className="hg-auth-enter">
          <PasswordField
            id="login-password"
            label="Password"
            autoComplete="current-password"
            showCapsLockHint
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            disabled={cooldown.active}
          />
        </div>

        {cooldown.active ? (
          <div className="alert alert-warning mb-0" role="status">
            Too many attempts. Try again in{' '}
            <span className="hg-numeric">{cooldown.remaining}</span>
            {cooldown.remaining === 1 ? ' second.' : ' seconds.'}
          </div>
        ) : null}

        <div className="hg-auth-enter hg-auth-submit">
          <SubmitButton loading={submitting} disabled={cooldown.active}>
            {submitting ? 'Signing you in…' : 'Sign in'}
          </SubmitButton>
        </div>
      </form>

      <div
        className="d-flex flex-column flex-sm-row justify-content-between gap-2 pt-3"
        style={{ color: 'var(--hg-fg-muted)' }}
      >
        <Link to="/auth/forgot-password">Forgot your password?</Link>
        <Link to="/auth/register">Create an account</Link>
      </div>
    </div>
  )
}
