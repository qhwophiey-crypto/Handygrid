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
import AuthStepProgress from './AuthStepProgress'
import {
  ContactFields,
  NameFields,
  PasswordStepFields,
} from './RegisterAccountSteps'

/**
 * Customer registration (flow 1) as the v5 stepped wizard inside the same
 * card: Role (the persistent segmented control) → Name → Email + Phone →
 * Password (+ consent) → submit. Production field ids/names, validation
 * copy (accountForm.js) and the register payload are unchanged; Continue
 * validates only the current step (reusing validateAccountForm, filtered),
 * and the final submit revalidates everything, jumping to the first invalid
 * step. Register NEVER logs in (grill Q5): on 201 the account is PENDING and
 * the screen routes to verification, carrying the email in location state —
 * never in the URL (PII discipline, PR #3 note). 409 branches on the server
 * code — PHONE_TAKEN on the phone field, EMAIL_TAKEN (or a codeless 409)
 * on the email field, each with a sign-in link and a jump back to the
 * contact step; other 409s surface as a form error. 422 maps field-by-field
 * (jumped to the first owning step); 429 arms the cooldown. Inline errors
 * are the only field display — a failed submit focuses the first invalid
 * field instead of rendering a summary box.
 *
 * The segmented control navigates to the sibling provider route carrying
 * the typed account form (and any provider form) in router state, so
 * switching Customer/Provider mid-signup loses nothing typed. The wizard
 * restarts at step 1 on the other route. The AuthTabs at the card top
 * navigate to sign-in carrying the selected intent in router state, and
 * this screen preselects its segmented control from a carried intent.
 */

// Account fields owned by each wizard step (1-based; step 1 is the role).
const ACCOUNT_STEP_FIELDS = [
  [],
  ['firstName', 'lastName'],
  ['email', 'phone'],
  ['password', 'confirmPassword', 'consent'],
]
const TOTAL_STEPS = ACCOUNT_STEP_FIELDS.length
const FIELD_STEP = Object.fromEntries(
  ACCOUNT_STEP_FIELDS.flatMap((fields, index) =>
    fields.map((field) => [field, index + 1]),
  ),
)

/**
 * First step that owns an errored field (unknown fields fall to the last
 * step, next to the submit).
 * @param {{ field: string }[]} list
 * @returns {number | null}
 */
function firstInvalidStep(list) {
  if (list.length === 0) return null
  return Math.min(
    ...list.map((entry) => FIELD_STEP[entry.field] ?? TOTAL_STEPS),
  )
}

/**
 * The current step's slice of the production account validation — same
 * messages and target ids, filtered to the fields this step owns.
 * @param {import('../../features/auth/accountForm').AccountForm} form
 * @param {number} step 1-based wizard step.
 */
function scopedAccountErrors(form, step) {
  const { list } = validateAccountForm(form, 'reg')
  const owned = new Set(ACCOUNT_STEP_FIELDS[step - 1])
  const scopedErrors = {}
  const scopedList = []
  for (const entry of list) {
    if (owned.has(entry.field)) {
      scopedErrors[entry.field] = entry.message
      scopedList.push(entry)
    }
  }
  return { fieldErrors: scopedErrors, list: scopedList }
}

export default function Register() {
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState(1)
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
  // Field to focus once the failed-submit render (possibly a jumped step)
  // has committed — replaces the old error summary's focus behaviour.
  const [pendingFocusId, setPendingFocusId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()
  const disabled = submitting || cooldown.active
  const isFinalStep = step === TOTAL_STEPS

  // After a failed Continue/submit render commits, move focus to the first
  // invalid field (guarded: the owning step may not render it).
  useEffect(() => {
    if (!pendingFocusId) return
    document.getElementById(pendingFocusId)?.focus()
    setPendingFocusId(null)
  }, [pendingFocusId, step, fieldErrors])

  /**
   * Queue focus for the first error on the step we land on.
   * @param {{ field: string, targetId?: string }[]} list
   * @param {number | null} [invalidStep]
   */
  function focusFirstInvalid(list, invalidStep) {
    const entry =
      list.find((item) => FIELD_STEP[item.field] === invalidStep) ?? list[0]
    if (entry?.targetId) setPendingFocusId(entry.targetId)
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

  function handleBack() {
    setPendingFocusId(null)
    setStep((current) => Math.max(1, current - 1))
  }

  /**
   * One submit path routed by the current step: Continue validates the
   * step's own fields and advances; the final submit revalidates the whole
   * form and jumps to the first invalid step before any network call.
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return
    setEmailTaken(false)
    setPhoneTaken(false)
    setFormError(null)

    if (!isFinalStep) {
      const scoped = scopedAccountErrors(form, step)
      setFieldErrors(scoped.fieldErrors)
      if (scoped.list.length === 0) {
        setPendingFocusId(null)
        setStep((current) => current + 1)
      } else {
        focusFirstInvalid(scoped.list, step)
      }
      return
    }

    const { fieldErrors: errors, list } = validateAccountForm(form, 'reg')
    setFieldErrors(errors)
    if (list.length > 0) {
      const invalidStep = firstInvalidStep(list)
      if (invalidStep) setStep(invalidStep)
      focusFirstInvalid(list, invalidStep)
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
        // The phone lives on the contact step.
        setStep(FIELD_STEP.phone)
        setPhoneTaken(true)
        setFieldErrors({ phone: 'This phone number already has an account.' })
        setPendingFocusId('reg-phone')
      } else if (
        error.status === 409 &&
        (error.code === 'EMAIL_TAKEN' || !error.code || error.code === 'HTTP_409')
      ) {
        // The email lives on the contact step. A codeless 409 keeps the
        // legacy email behaviour (normalised errors use HTTP_409 then).
        setStep(FIELD_STEP.email)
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
        const invalidStep = firstInvalidStep(list)
        if (invalidStep) setStep(invalidStep)
        focusFirstInvalid(list, invalidStep)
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

      <AuthStepProgress currentStep={step} totalSteps={TOTAL_STEPS} />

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

        {step === 2 ? (
          <div className="hg-auth-enter hg-step-panel" key="step-2">
            <NameFields
              form={form}
              errors={fieldErrors}
              onChange={handleChange}
              idPrefix="reg"
              disabled={disabled}
            />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="hg-auth-enter hg-step-panel" key="step-3">
            <ContactFields
              form={form}
              errors={fieldErrors}
              onChange={handleChange}
              idPrefix="reg"
              disabled={disabled}
              emailTaken={emailTaken}
              phoneTaken={phoneTaken}
            />
          </div>
        ) : null}

        {step === TOTAL_STEPS ? (
          <div className="hg-auth-enter hg-step-panel" key={`step-${TOTAL_STEPS}`}>
            <PasswordStepFields
              form={form}
              errors={fieldErrors}
              onChange={handleChange}
              idPrefix="reg"
              disabled={disabled}
              showChecklist={form.password.length > 0}
            />
          </div>
        ) : null}

        <div className="hg-auth-enter hg-auth-submit d-flex gap-2">
          {step > 1 ? (
            <button
              type="button"
              className="btn btn-outline-primary hg-submit"
              style={{ color: 'var(--hg-fg)' }}
              onClick={handleBack}
              disabled={disabled}
            >
              Back
            </button>
          ) : null}
          <SubmitButton loading={submitting} disabled={cooldown.active}>
            {isFinalStep
              ? submitting
                ? 'Creating your account…'
                : 'Create account'
              : 'Continue'}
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
