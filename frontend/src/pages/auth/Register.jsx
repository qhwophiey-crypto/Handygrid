import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import {
  emptyAccountForm,
  toRegisterPayload,
  validateAccountForm,
} from '../../features/auth/accountForm'
import ErrorSummary from '../../components/forms/ErrorSummary'
import SubmitButton from '../../components/forms/SubmitButton'
import AuthIntentSegmentedControl from './AuthIntentSegmentedControl'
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
 * never in the URL (PII discipline, PR #3 note). 409 EMAIL_TAKEN maps inline
 * with a sign-in link (jumped back to the contact step); 422 maps
 * field-by-field (jumped to the first owning step); 429 arms the cooldown.
 *
 * The segmented control navigates to the sibling provider route carrying
 * the typed account form (and any provider form) in router state, so
 * switching Customer/Provider mid-signup loses nothing typed. The wizard
 * restarts at step 1 on the other route.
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
 * step so the summary still shows next to the submit).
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
  const { fieldErrors, list } = validateAccountForm(form, 'reg')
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
  // A sibling-route switch arrives with the other screen's typed forms in
  // router state; keep them so switching back loses nothing.
  const [carriedProviderForm] = useState(() => location.state?.providerForm ?? null)
  const [form, setForm] = useState(() => ({
    ...emptyAccountForm(),
    ...(location.state?.accountForm ?? {}),
  }))
  const [fieldErrors, setFieldErrors] = useState({})
  const [summaryErrors, setSummaryErrors] = useState([])
  const [formError, setFormError] = useState(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()
  const disabled = submitting || cooldown.active
  const isFinalStep = step === TOTAL_STEPS

  /**
   * Segmented intent: choosing Provider navigates to the sibling register
   * route, carrying the typed forms in router state (never the URL).
   * @param {'customer' | 'provider'} next
   */
  function handleIntentChange(next) {
    if (next !== 'provider') return
    navigate('/auth/register/provider', {
      state: { accountForm: form, providerForm: carriedProviderForm },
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
    setSummaryErrors([])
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
    setFormError(null)

    if (!isFinalStep) {
      const scoped = scopedAccountErrors(form, step)
      setFieldErrors(scoped.fieldErrors)
      setSummaryErrors(scoped.list)
      if (scoped.list.length === 0) {
        setStep((current) => current + 1)
      }
      return
    }

    const { fieldErrors: errors, list } = validateAccountForm(form, 'reg')
    setFieldErrors(errors)
    setSummaryErrors(list)
    if (list.length > 0) {
      const invalidStep = firstInvalidStep(list)
      if (invalidStep) setStep(invalidStep)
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
      } else if (error.status === 409) {
        // The email lives on the contact step.
        setStep(FIELD_STEP.email)
        setEmailTaken(true)
        setFieldErrors({ email: 'This email already has an account.' })
        setSummaryErrors([
          { field: 'email', message: 'This email already has an account.', targetId: 'reg-email' },
        ])
      } else if (error.status === 422 && error.fieldErrors.length > 0) {
        const mapped = {}
        const summary = error.fieldErrors.map((fieldError) => ({
          field: fieldError.field,
          message: fieldError.message,
          targetId: `reg-${fieldError.field}`,
        }))
        for (const fieldError of summary) mapped[fieldError.field] = fieldError.message
        setFieldErrors(mapped)
        setSummaryErrors(summary)
        const invalidStep = firstInvalidStep(summary)
        if (invalidStep) setStep(invalidStep)
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="hg-login-card mx-auto" style={{ maxWidth: '30rem' }}>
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

      <ErrorSummary errors={summaryErrors} />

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

      <form onSubmit={handleSubmit} noValidate className="hg-auth-stagger hg-form-stack">
        <div className="hg-auth-enter">
          <AuthIntentSegmentedControl
            value="customer"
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
