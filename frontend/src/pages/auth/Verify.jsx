import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { rememberLastPortal, roleHome } from '../../features/auth/roles'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import OtpCodeField from '../../components/forms/OtpCodeField'
import SubmitButton from '../../components/forms/SubmitButton'

/**
 * Verification (flow 3): one screen, five purposes — REGISTRATION in v1's
 * entry points (register, blocked unverified login), EMAIL/PHONE_CHANGE and
 * PASSWORD_RESET reuse it later. Channel EMAIL/SMS for registration, with
 * SMS offered only when the backend reports SMS delivery available. The
 * target arrives in location state, never in the URL.
 *
 * Successful REGISTRATION verification issues a real session and opens the
 * user's dashboard immediately (no second sign in). 409 already-used: dead
 * end. 410 expired / 422 wrong code: inline + clear for retry. 429: shared
 * countdown. One accessible OTP input supports paste and WebOTP autofill.
 */

const PURPOSE_COPY = {
  REGISTRATION: {
    EMAIL: {
      heading: 'Check your email',
      body: 'We sent a 6-digit code to verify your address.',
      success: 'Verified. Opening your dashboard.',
    },
    SMS: {
      heading: 'Check your phone',
      body: 'We sent a 6-digit code by text to verify your phone number.',
      success: 'Verified. Opening your dashboard.',
    },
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

const SMS_HEADING_FALLBACK = 'Check your phone'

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

export default function Verify() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { status, user, acceptSession } = useAuth()

  const purpose = searchParams.get('purpose') ?? 'REGISTRATION'
  const initialChannel = (searchParams.get('channel') ?? 'EMAIL').toUpperCase()
  const [channel, setChannel] = useState(initialChannel === 'SMS' ? 'SMS' : 'EMAIL')
  const [capabilities, setCapabilities] = useState({
    smsAvailable: false,
    emailAvailable: true,
    channels: ['EMAIL'],
  })

  const target =
    location.state?.email ??
    location.state?.identifier ??
    (purpose === 'REGISTRATION' && status === 'authenticated' && user?.email
      ? user.email
      : '')

  const registrationCopy =
    channel === 'SMS' ? PURPOSE_COPY.REGISTRATION.SMS : PURPOSE_COPY.REGISTRATION.EMAIL
  const copy =
    purpose === 'REGISTRATION' ? registrationCopy : (PURPOSE_COPY[purpose] ?? DEFAULT_COPY)
  const heading = purpose === 'REGISTRATION' && channel === 'SMS' ? (copy.heading || SMS_HEADING_FALLBACK) : copy.heading

  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [formError, setFormError] = useState(null)
  const [deadEnd, setDeadEnd] = useState(null)
  const [succeeded, setSucceeded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [webOtpGeneration, setWebOtpGeneration] = useState(0)
  // Attempt lock (429 on code submission) disables the form; resend
  // cooldown only gates sending another code so an existing code can still
  // be entered during the wait.
  const cooldown = useAttemptCooldown()
  const resendCooldown = useAttemptCooldown()
  const resendWait = cooldown.active ? cooldown : resendCooldown
  const autoSentRef = useRef(false)
  const redirectTimerRef = useRef(null)
  const destinationRef = useRef('/auth/login')

  useEffect(() => {
    let cancelled = false
    authService
      .fetchCapabilities()
      .then((caps) => {
        if (cancelled || !caps) return
        setCapabilities((current) => ({ ...current, ...caps }))
        if (caps.smsAvailable === false && channel === 'SMS') setChannel('EMAIL')
      })
      .catch(() => {
        // Capability lookup failed: keep the safe Email-only default.
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current)
    },
    [],
  )

  async function submitCode(value) {
    if (submitting || succeeded || deadEnd) return
    if (!/^\d{6}$/.test(value)) {
      setCodeError('Enter the 6-digit code we sent you.')
      return
    }
    setSubmitting(true)
    setCodeError(null)
    setFormError(null)
    setNotice(null)
    setWebOtpGeneration((generation) => generation + 1)
    try {
      let verifiedUser = null
      if (purpose === 'PHONE_CHANGE') {
        await authService.verifyPhone(target, value, purpose)
      } else if (purpose === 'REGISTRATION') {
        const data = await authService.verifyRegistration(target, value, channel)
        acceptSession(data)
        verifiedUser = data.user
      } else {
        await authService.verifyEmail(target, value, purpose)
      }
      const destination =
        purpose === 'REGISTRATION' ? roleHome(verifiedUser) : '/auth/login'
      if (purpose === 'REGISTRATION') rememberLastPortal(destination)
      destinationRef.current = destination
      setSucceeded(true)
      // Check draw, then land in the verified user's dashboard (or login for
      // the change flows).
      redirectTimerRef.current = window.setTimeout(() => {
        navigate(destinationRef.current, { replace: true })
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

  async function handleResend(channelOverride, { auto = false } = {}) {
    if (resending || cooldown.active || resendCooldown.active || succeeded || deadEnd) return
    const resendChannel = channelOverride ?? channel
    setResending(true)
    setFormError(null)
    setCodeError(null)
    if (!auto) setNotice(null)
    try {
      const { retryAfterSeconds: seconds } = await authService.resend({
        channel: resendChannel,
        purpose,
        target,
      })
      resendCooldown.start(seconds)
      setCode('')
      setNotice(
        resendChannel === 'SMS'
          ? 'New code sent. Check your texts.'
          : 'New code sent. Check your inbox.',
      )
      setWebOtpGeneration((generation) => generation + 1)
    } catch (error) {
      if (error.status === 429) {
        resendCooldown.start(retryAfterSeconds(error))
      } else {
        setFormError(error.message)
      }
    } finally {
      setResending(false)
    }
  }

  // Arriving from a blocked unverified login: try a fresh code right away
  // unless the 30 second cooldown is still running.
  useEffect(() => {
    if (
      purpose !== 'REGISTRATION' ||
      !location.state?.autoSend ||
      !target ||
      autoSentRef.current
    ) {
      return
    }
    autoSentRef.current = true
    void handleResend(channel, { auto: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purpose, target])

  // Single-input auto submit when six digits are entered or autofilled.
  useEffect(() => {
    if (code.length === 6 && !submitting && !succeeded && !deadEnd) {
      void submitCode(code)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  // WebOTP: on supporting Android browsers, ask for the SMS code bound to
  // this origin. Abort whenever the code request state changes or on unmount.
  useEffect(() => {
    if (
      purpose !== 'REGISTRATION' ||
      channel !== 'SMS' ||
      succeeded ||
      deadEnd ||
      submitting
    ) {
      return undefined
    }
    if (typeof window === 'undefined' || !('OTPCredential' in window)) {
      return undefined
    }
    const credentials =
      typeof navigator !== 'undefined' ? navigator.credentials : null
    if (!credentials || typeof credentials.get !== 'function') {
      return undefined
    }
    const controller = new AbortController()
    let active = true
    Promise.resolve(
      credentials.get({ otp: { transport: ['sms'] }, signal: controller.signal }),
    )
      .then((otp) => {
        if (!active || !otp?.code) return
        const digits = String(otp.code).replace(/\D/g, '').slice(0, 6)
        if (digits.length === 6) setCode(digits)
      })
      .catch(() => {
        // Cancellation or unsupported transport: the manual input still works.
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [purpose, channel, succeeded, deadEnd, submitting, webOtpGeneration])

  // Channel switch: choosing SMS flips the channel and asks the server for a
  // fresh code unless the shared cooldown is still running.
  function switchChannel(nextChannel) {
    if (nextChannel === channel || succeeded) return
    if (nextChannel === 'SMS' && !capabilities.smsAvailable) return
    setChannel(nextChannel)
    setCodeError(null)
    setNotice(null)
    setCode('')
    if (!cooldown.active && !resendCooldown.active) void handleResend(nextChannel)
  }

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
          {heading}
        </h1>
        <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
          Open the verification screen from where you started. We cannot verify
          an address we do not have.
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
        {heading}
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
          {channel === 'SMS' ? 'This phone number is already verified.' : 'This email is already verified.'}{' '}
          No new code is needed. Sign in and continue where you left off.{' '}
          <Link to="/auth/login">Sign in</Link>
        </div>
      ) : null}

      {cooldown.active ? (
        <div className="alert alert-warning mb-3" role="status">
          Too many attempts. Try again in{' '}
          <span className="hg-numeric">{cooldown.remaining}</span>{' '}
          {cooldown.remaining === 1 ? 'second.' : 'seconds.'}
        </div>
      ) : resendCooldown.active && !succeeded ? (
        <div className="alert alert-warning mb-3" role="status">
          You can send another code in{' '}
          <span className="hg-numeric">{resendCooldown.remaining}</span>{' '}
          {resendCooldown.remaining === 1 ? 'second.' : 'seconds.'}
        </div>
      ) : null}

      {notice && !succeeded ? (
        <div className="alert alert-info mb-3" role="status">
          {notice}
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
              if (code.length === 6) {
                void submitCode(code)
              } else {
                setCodeError('Enter the 6-digit code we sent you.')
                document.getElementById('verify-code')?.focus()
              }
            }}
            noValidate
          >
            {purpose === 'REGISTRATION' ? (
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
                {capabilities.smsAvailable ? (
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
                ) : null}
              </div>
            ) : null}
            {purpose === 'REGISTRATION' && channel === 'SMS' ? (
              <p className="small text-muted mb-3">
                We&apos;ll text the code to the phone number on your account.
              </p>
            ) : null}
            <OtpCodeField
              id="verify-code"
              value={code}
              onChange={(next) => {
                setCode(next)
                if (codeError) setCodeError(null)
                if (notice) setNotice(null)
              }}
              error={codeError}
              disabled={submitting || cooldown.active}
            />

            <div className="d-grid gap-2 pt-4">
              <SubmitButton loading={submitting} disabled={cooldown.active}>
                {submitting ? 'Checking your code…' : 'Confirm'}
              </SubmitButton>
              <button
                type="button"
                className="btn btn-link hg-resend-link"
                onClick={() => handleResend()}
                disabled={resending || resendWait.active || succeeded}
              >
                {resending
                  ? 'Sending a new code…'
                  : resendWait.active
                    ? `Resend code in ${resendWait.remaining}s`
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
