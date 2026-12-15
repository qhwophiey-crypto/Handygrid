import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import {
  emptyAccountForm,
  toRegisterPayload,
  validateAccountForm,
} from '../../features/auth/accountForm'
import SubmitButton from '../../components/forms/SubmitButton'
import AuthIntentSegmentedControl from './AuthIntentSegmentedControl'
import AuthTabs from '../../components/auth/AuthTabs'
import { AccountStepFields } from './RegisterAccountSteps'

/**
 * Customer registration (flow 1) as a single-page form inside the same
 * card: the persistent segmented control, then Name, Contact and
 * Password (+ consent) in one flow with one "Create account" submit.
 * Production field ids/names, validation copy (accountForm.js) and the
 * register payload are unchanged. Submit revalidates the whole form
 * (validateAccountForm) and focuses the first invalid field. Register
 * NEVER logs in (grill Q5): on 201 the account is PENDING and the screen
 * routes to verification, carrying the email in location state — never in
 * the URL (PII discipline, PR #3 note). 409 branches on the server code —
 * PHONE_TAKEN on the phone field, EMAIL_TAKEN (or a codeless 409) on the
 * email field, each with a sign-in link; other 409s surface as a form
 * error. 422 maps field-by-field; 429 arms the cooldown. Inline errors
 * are the only field display — a failed submit focuses the first invalid
 * field instead of rendering a summary box. All fields live on this one
 * page, so server errors need no step jumps.
 *
 * The segmented control navigates to the sibling provider route carrying
 * the typed account form (and any provider form) in router state, so
 * switching Customer/Provider mid-signup loses nothing typed; the
 * provider screen starts at its step 1. The AuthTabs at the card top
 * navigate to sign-in carrying the selected intent in router state, and
 * this screen preselects its segmented control from a carried intent.
 */

export default function Register() {
  const navigate = useNavigate()
  const location = useLocation()
  // Segmented intent: preselected from router state when the Sign-in tab
  // (or a sibling switch) carried one; else this route's Customer default.
  const carriedIntent = location.state?.intent
  const [intent, setIntent] = useState(() =>
    carriedIntent === 'provider' || carriedIntent === 'customer'
      ? carriedIntent
      : 'customer',
  )
  // A sibling-route switch arrives with the other screen's typed forms in
  // router state; keep them so switching back loses nothing.
  const [carriedProviderForm] = useState(() => location.state?.providerForm ?? null)
  const [form, setForm] = useState(() => ({
    ...emptyAccountForm(),
    ...(location.state?.accountForm ?? {}),
  }))
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [phoneTaken, setPhoneTaken] = useState(false)
  // Field to focus once the failed-submit render has committed — replaces
  // the old error summary's focus behaviour.
  const [pendingFocusId, setPendingFocusId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()
  const disabled = submitting || cooldown.active

  // After a failed submit render commits, move focus to the first invalid
  // field.
  useEffect(() => {
    if (!pendingFocusId) return
    document.getElementById(pendingFocusId)?.focus()
    setPendingFocusId(null)
  }, [pendingFocusId, fieldErrors])

  /**
   * Queue focus for the first error in the list.
   * @param {{ targetId?: string }[]} list
   */
  function focusFirstInvalid(list) {
    if (list[0]?.targetId) setPendingFocusId(list[0].targetId)
  }

  /**
   * Segmented intent: choosing Provider navigates to the sibling register
   * route, carrying the typed forms in router state (never the URL).
   * @param {'customer' | 'provider'} next
   */
  function handleIntentChange(next) {
    if (next !== 'provider') {
      setIntent('customer')
      return
    }
    navigate('/auth/register/provider', {
      state: { accountForm: form, providerForm: carriedProviderForm, intent: 'provider' },
    })
  }

  /**
   * @param {string} field
   * @param {string | boolean} value
   */
  function handleChange(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const { [field]: _cleared, ...rest } = current
        return rest
      })
    }
  }

  /**
   * Single-page submit: revalidate the whole form and focus the first
   * invalid field before any network call; on success call the API once.
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return
    setEmailTaken(false)
    setPhoneTaken(false)
    setFormError(null)

    const { fieldErrors: errors, list } = validateAccountForm(form, 'reg')
    setFieldErrors(errors)
    if (list.length > 0) {
      focusFirstInvalid(list)
      return
    }

    setSubmitting(true)
    try {
      await authService.register(toRegisterPayload(form))
      // Check-your-email state -> verification screen (PR #5 lands it; the
      // route already points there with its purpose/channel params).
      navigate('/auth/verify?purpose=REGISTRATION&channel=EMAIL', {
        state: { email: form.email.trim().toLowerCase() },
        replace: true,
      })
    } catch (error) {
      if (error.status === 429) {
        setFormError(null)
        cooldown.start(retryAfterSeconds(error))
      } else if (error.status === 409 && error.code === 'PHONE_TAKEN') {
        setPhoneTaken(true)
        setFieldErrors({ phone: 'This phone number already has an account.' })
        setPendingFocusId('reg-phone')
      } else if (
        error.status === 409 &&
        (error.code === 'EMAIL_TAKEN' || !error.code || error.code === 'HTTP_409')
      ) {
        // A codeless 409 keeps the legacy email behaviour
        // (normalised errors use HTTP_409 then).
        setEmailTaken(true)
        setFieldErrors({ email: 'This email already has an account.' })
        setPendingFocusId('reg-email')
      } else if (error.status === 409) {
        setFormError(error.message)
      } else if (error.status === 422 && error.fieldErrors?.length > 0) {
        const mapped = {}
        const list = error.fieldErrors.map((fieldError) => ({
          field: fieldError.field,
          message: fieldError.message,
          targetId: `reg-${fieldError.field}`,
        }))
        for (const fieldError of list) mapped[fieldError.field] = fieldError.message
        setFieldErrors(mapped)
        focusFirstInvalid(list)
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="hg-login-card mx-auto" style={{ maxWidth: '30rem' }}>
      <AuthTabs active="create" intent={intent} disabled={disabled} />
      <h1
        className="mb-1"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Create your account
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        We&apos;ll send a code to your email, then you can set up your profile
        and start booking.
      </p>

      {formError ? (
        <div className="alert alert-danger mb-3" role="alert">
          {formError}
        </div>
      ) : null}

      {cooldown.active ? (
        <div className="alert alert-warning mb-3" role="status">
          Too many attempts. Try again in{' '}
          <span className="hg-numeric">{cooldown.remaining}</span>{' '}
          {cooldown.remaining === 1 ? 'second.' : 'seconds.'}
        </div>
      ) : null}

      <form
        id="auth-form-panel"
        role="tabpanel"
        aria-labelledby="hg-auth-tab-create"
        onSubmit={handleSubmit}
        noValidate
        className="hg-auth-stagger hg-form-stack"
      >
        <div className="hg-auth-enter">
          <AuthIntentSegmentedControl
            value={intent}
            onChange={handleIntentChange}
            ariaLabel="I am joining as"
            disabled={disabled}
          />
        </div>

        <div className="hg-auth-enter">
          <AccountStepFields
            form={form}
            errors={fieldErrors}
            onChange={handleChange}
            idPrefix="reg"
            disabled={disabled}
            emailTaken={emailTaken}
            phoneTaken={phoneTaken}
            showChecklist={form.password.length > 0}
          />
        </div>

        <div className="hg-auth-enter hg-auth-submit d-flex gap-2">
          <SubmitButton loading={submitting} disabled={cooldown.active}>
            {submitting ? 'Creating your account…' : 'Create account'}
          </SubmitButton>
        </div>
      </form>

      <div
        className="d-flex flex-column flex-sm-row justify-content-between gap-2 pt-3"
        style={{ color: 'var(--hg-fg-muted)' }}
      >
        <span>
          Already have an account? <Link to="/auth/login">Sign in</Link>
        </span>
      </div>
    </div>
  )
}
