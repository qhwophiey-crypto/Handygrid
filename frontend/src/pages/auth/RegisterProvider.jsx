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
 * Provider registration (flow 1) as the v5 stepped wizard inside the same
 * card (mirroring the customer screen and sign-in): Role (the persistent
 * segmented control) → Name → Email + Phone → Your craft (provider type,
 * display name, business name for BUSINESS, headline, years of experience)
 * → Password (+ consent) → submit. The craft step keeps its own accent and
 * copy; no document upload — that belongs to provider verification, and this
 * flow ends at its hand-off. The whole wizard submits once: account +
 * provider basics ride together (B-1 provider extension, api-needs), with
 * the production payload keys unchanged. Continue validates only the
 * current step (production messages, filtered); the final submit
 * revalidates everything and jumps to the first invalid step. Server
 * errors split back onto the step that owns each field.
 *
 * The segmented control navigates to the sibling customer route carrying
 * the typed account + provider forms in router state (never the URL), so
 * switching Provider/Customer mid-signup loses nothing typed. The wizard
 * restarts at step 1 on the other route.
 */

const PROVIDER_TYPES = [
  {
    value: 'INDIVIDUAL',
    title: 'Individual craftsperson',
    description: 'You, your craft and your tools.',
  },
  {
    value: 'BUSINESS',
    title: 'Business',
    description: 'A registered company or workshop.',
  },
]

const emptyProviderForm = () => ({
  providerType: '',
  displayName: '',
  businessName: '',
  headline: '',
  yearsOfExperience: '',
})

/**
 * @param {ReturnType<typeof emptyProviderForm>} form
 * @returns {{ fieldErrors: Record<string, string>, list: { field: string, message: string, targetId: string }[] }}
 */
function validateProviderForm(form) {
  const fieldErrors = {}
  if (form.providerType !== 'INDIVIDUAL' && form.providerType !== 'BUSINESS') {
    fieldErrors.providerType = 'Choose your provider type.'
  }
  if (!form.displayName.trim()) {
    fieldErrors.displayName = 'Enter the name customers will see.'
  } else if (form.displayName.trim().length > 60) {
    fieldErrors.displayName = 'Display name is up to 60 characters.'
  }
  if (form.providerType === 'BUSINESS' && !form.businessName.trim()) {
    fieldErrors.businessName = 'Enter your business name.'
  }
  if (form.headline.trim().length > 120) {
    fieldErrors.headline = 'Headline is up to 120 characters.'
  }
  const years = Number(form.yearsOfExperience)
  if (
    form.yearsOfExperience === '' ||
    !Number.isInteger(years) ||
    years < 0 ||
    years > 60
  ) {
    fieldErrors.yearsOfExperience = 'Enter your years of experience (0–60).'
  }
  const list = Object.entries(fieldErrors).map(([field, message]) => ({
    field,
    message,
    targetId: `pro-${field}`,
  }))
  return { fieldErrors, list }
}

// Fields owned by each wizard step (1-based; step 1 is the role, step 4 the
// provider craft basics, step 5 password + consent).
const STEP_FIELDS = [
  [],
  ['firstName', 'lastName'],
  ['email', 'phone'],
  ['providerType', 'displayName', 'businessName', 'headline', 'yearsOfExperience'],
  ['password', 'confirmPassword', 'consent'],
]
const TOTAL_STEPS = STEP_FIELDS.length
const CRAFT_STEP = 4
const FIELD_STEP = Object.fromEntries(
  STEP_FIELDS.flatMap((fields, index) =>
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
 * The current account step's slice of the production account validation —
 * same messages and target ids, filtered to the fields this step owns.
 * @param {import('../../features/auth/accountForm').AccountForm} form
 * @param {number} step 1-based wizard step.
 */
function scopedAccountErrors(form, step) {
  const { fieldErrors, list } = validateAccountForm(form, 'reg-pro')
  const owned = new Set(STEP_FIELDS[step - 1])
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

export default function RegisterProvider() {
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState(1)
  // A sibling-route switch arrives with the other screen's typed forms in
  // router state (see Register.jsx).
  const [account, setAccount] = useState(() => ({
    ...emptyAccountForm(),
    ...(location.state?.accountForm ?? {}),
  }))
  const [provider, setProvider] = useState(() => ({
    ...emptyProviderForm(),
    ...(location.state?.providerForm ?? {}),
  }))
  const [accountErrors, setAccountErrors] = useState({})
  const [providerErrors, setProviderErrors] = useState({})
  const [summaryErrors, setSummaryErrors] = useState([])
  const [formError, setFormError] = useState(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()
  const disabled = submitting || cooldown.active
  const isFinalStep = step === TOTAL_STEPS

  /**
   * Segmented intent: choosing Customer navigates to the sibling register
   * route, carrying the typed forms in router state (never the URL).
   * @param {'customer' | 'provider'} next
   */
  function handleIntentChange(next) {
    if (next !== 'customer') return
    navigate('/auth/register', {
      state: { accountForm: account, providerForm: provider },
    })
  }

  /**
   * @param {string} field
   * @param {string | boolean} value
   */
  function handleAccountChange(field, value) {
    setAccount((current) => ({ ...current, [field]: value }))
    if (accountErrors[field]) {
      setAccountErrors((current) => {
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
   * step's own fields (account steps via accountForm.js, the craft step via
   * validateProviderForm) and advances; the final submit revalidates the
   * account and the craft basics, jumps to the first invalid step on any
   * error, and only then calls the API once.
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return
    setFormError(null)
    setEmailTaken(false)

    if (!isFinalStep) {
      if (step === CRAFT_STEP) {
        const { fieldErrors: errors, list } = validateProviderForm(provider)
        setProviderErrors(errors)
        setSummaryErrors(list)
        if (list.length === 0) {
          setStep((current) => current + 1)
        }
        return
      }
      const scoped = scopedAccountErrors(account, step)
      setAccountErrors(scoped.fieldErrors)
      setSummaryErrors(scoped.list)
      if (scoped.list.length === 0) {
        setStep((current) => current + 1)
      }
      return
    }

    const accountResult = validateAccountForm(account, 'reg-pro')
    const providerResult = validateProviderForm(provider)
    setAccountErrors(accountResult.fieldErrors)
    setProviderErrors(providerResult.fieldErrors)
    const combined = [...accountResult.list, ...providerResult.list].sort(
      (a, b) =>
        (FIELD_STEP[a.field] ?? TOTAL_STEPS) -
        (FIELD_STEP[b.field] ?? TOTAL_STEPS),
    )
    setSummaryErrors(combined)
    if (combined.length > 0) {
      const invalidStep = firstInvalidStep(combined)
      if (invalidStep) setStep(invalidStep)
      return
    }
    void submitRegistration()
  }

  async function submitRegistration() {
    setSubmitting(true)
    try {
      await authService.register({
        ...toRegisterPayload(account),
        provider: {
          providerType: provider.providerType,
          displayName: provider.displayName.trim(),
          businessName: provider.businessName.trim() || undefined,
          headline: provider.headline.trim() || undefined,
          yearsOfExperience: Number(provider.yearsOfExperience),
        },
      })
      // Ends at the verification hand-off (never document upload): the
      // provider shell's verification area takes over after email checks.
      navigate('/auth/verify?purpose=REGISTRATION&channel=EMAIL', {
        state: { email: account.email.trim().toLowerCase() },
        replace: true,
      })
    } catch (error) {
      if (error.status === 429) {
        setFormError(null)
        cooldown.start(retryAfterSeconds(error))
      } else if (error.status === 409) {
        // The email collision belongs to the contact step.
        setStep(FIELD_STEP.email)
        setEmailTaken(true)
        setAccountErrors({ email: 'This email already has an account.' })
        setSummaryErrors([
          {
            field: 'email',
            message: 'This email already has an account.',
            targetId: 'reg-pro-email',
          },
        ])
      } else if (error.status === 422 && error.fieldErrors.length > 0) {
        // Split server errors back onto the step that owns each field.
        const accountFields = new Set([
          'firstName',
          'lastName',
          'email',
          'phone',
          'password',
          'confirmPassword',
          'consent',
        ])
        const mappedAccount = {}
        const mappedProvider = {}
        const summary = []
        for (const fieldError of error.fieldErrors) {
          const isAccount = accountFields.has(fieldError.field)
          const target = isAccount ? mappedAccount : mappedProvider
          target[fieldError.field] = fieldError.message
          summary.push({
            field: fieldError.field,
            message: fieldError.message,
            targetId: `${isAccount ? 'reg-pro' : 'pro'}-${fieldError.field}`,
          })
        }
        setAccountErrors((current) => ({ ...current, ...mappedAccount }))
        setProviderErrors((current) => ({ ...current, ...mappedProvider }))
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
    <div className="hg-login-card mx-auto hg-provider-accent" style={{ maxWidth: '30rem' }}>
      <h1
        className="mb-1"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Offer your craft
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        Set up your account, then describe your craft. We&apos;ll verify your
        email, and our team reviews your profile before it goes live.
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

      <form onSubmit={handleSubmit} noValidate className="hg-auth-stagger">
        <div className="hg-auth-enter">
          <AuthIntentSegmentedControl
            value="provider"
            onChange={handleIntentChange}
            ariaLabel="I am joining as"
            disabled={disabled}
          />
        </div>

        {step === 2 ? (
          <div className="hg-auth-enter hg-step-panel" key="step-2">
            <NameFields
              form={account}
              errors={accountErrors}
              onChange={handleAccountChange}
              idPrefix="reg-pro"
              disabled={disabled}
            />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="hg-auth-enter hg-step-panel" key="step-3">
            <ContactFields
              form={account}
              errors={accountErrors}
              onChange={handleAccountChange}
              idPrefix="reg-pro"
              disabled={disabled}
              emailTaken={emailTaken}
            />
          </div>
        ) : null}

        {step === CRAFT_STEP ? (
          <div className="hg-auth-stagger hg-step-panel" key="step-4">
            <div className="hg-auth-enter d-grid gap-2">
              <span className="fw-semibold" id="pro-providerType-label">
                Provider type
              </span>
              {PROVIDER_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={`hg-choice d-flex align-items-start gap-2${
                    provider.providerType === type.value ? ' hg-choice-selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="providerType"
                    className="form-check-input mt-1"
                    value={type.value}
                    checked={provider.providerType === type.value}
                    onChange={() => setProvider((p) => ({ ...p, providerType: type.value }))}
                    aria-describedby={providerErrors.providerType ? 'pro-providerType-error' : undefined}
                    disabled={disabled}
                  />
                  <span>
                    <span className="d-block fw-semibold">{type.title}</span>
                    <span style={{ color: 'var(--hg-fg-muted)' }}>{type.description}</span>
                  </span>
                </label>
              ))}
              {providerErrors.providerType ? (
                <div
                  id="pro-providerType-error"
                  className="hg-field-error"
                  role="alert"
                >
                  {providerErrors.providerType}
                </div>
              ) : null}
            </div>

            <div className="hg-auth-enter pt-4">
              <label htmlFor="pro-displayName" className="form-label fw-semibold">
                Display name <span aria-hidden="true">*</span>
              </label>
              <input
                id="pro-displayName"
                name="displayName"
                className={`form-control${providerErrors.displayName ? ' is-invalid' : ''}`}
                autoComplete="organization"
                value={provider.displayName}
                onChange={(event) =>
                  setProvider((p) => ({ ...p, displayName: event.target.value }))
                }
                aria-invalid={providerErrors.displayName ? true : undefined}
                aria-describedby={providerErrors.displayName ? 'pro-displayName-error' : undefined}
                disabled={disabled}
                required
              />
              {providerErrors.displayName ? (
                <div id="pro-displayName-error" className="hg-field-error" role="alert">
                  {providerErrors.displayName}
                </div>
              ) : (
                <div className="form-text">The name customers see on your grid page.</div>
              )}
            </div>

            {provider.providerType === 'BUSINESS' ? (
              <div className="hg-auth-enter pt-4">
                <label htmlFor="pro-businessName" className="form-label fw-semibold">
                  Business name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="pro-businessName"
                  name="businessName"
                  className={`form-control${providerErrors.businessName ? ' is-invalid' : ''}`}
                  value={provider.businessName}
                  onChange={(event) =>
                    setProvider((p) => ({ ...p, businessName: event.target.value }))
                  }
                  aria-invalid={providerErrors.businessName ? true : undefined}
                  aria-describedby={providerErrors.businessName ? 'pro-businessName-error' : undefined}
                  disabled={disabled}
                  required
                />
                {providerErrors.businessName ? (
                  <div id="pro-businessName-error" className="hg-field-error" role="alert">
                    {providerErrors.businessName}
                  </div>
                ) : (
                  <div className="form-text">Only needed for businesses.</div>
                )}
              </div>
            ) : null}

            <div className="hg-auth-enter pt-4">
              <label htmlFor="pro-headline" className="form-label fw-semibold">
                Headline
              </label>
              <input
                id="pro-headline"
                name="headline"
                className={`form-control${providerErrors.headline ? ' is-invalid' : ''}`}
                value={provider.headline}
                onChange={(event) =>
                  setProvider((p) => ({ ...p, headline: event.target.value }))
                }
                aria-invalid={providerErrors.headline ? true : undefined}
                aria-describedby={providerErrors.headline ? 'pro-headline-error' : undefined}
                disabled={disabled}
              />
              {providerErrors.headline ? (
                <div id="pro-headline-error" className="hg-field-error" role="alert">
                  {providerErrors.headline}
                </div>
              ) : (
                <div className="form-text">Optional. One line about what you do.</div>
              )}
            </div>

            <div className="hg-auth-enter pt-4">
              <label htmlFor="pro-yearsOfExperience" className="form-label fw-semibold">
                Years of experience <span aria-hidden="true">*</span>
              </label>
              <input
                id="pro-yearsOfExperience"
                name="yearsOfExperience"
                type="number"
                min={0}
                max={60}
                step={1}
                inputMode="numeric"
                className={`form-control${providerErrors.yearsOfExperience ? ' is-invalid' : ''}`}
                value={provider.yearsOfExperience}
                onChange={(event) =>
                  setProvider((p) => ({ ...p, yearsOfExperience: event.target.value }))
                }
                aria-invalid={providerErrors.yearsOfExperience ? true : undefined}
                aria-describedby={
                  providerErrors.yearsOfExperience ? 'pro-yearsOfExperience-error' : undefined
                }
                disabled={disabled}
                required
              />
              {providerErrors.yearsOfExperience ? (
                <div
                  id="pro-yearsOfExperience-error"
                  className="hg-field-error"
                  role="alert"
                >
                  {providerErrors.yearsOfExperience}
                </div>
              ) : (
                <div className="form-text">An honest number. Customers care.</div>
              )}
            </div>
          </div>
        ) : null}

        {step === TOTAL_STEPS ? (
          <div className="hg-auth-enter hg-step-panel" key={`step-${TOTAL_STEPS}`}>
            <PasswordStepFields
              form={account}
              errors={accountErrors}
              onChange={handleAccountChange}
              idPrefix="reg-pro"
              disabled={disabled}
              showChecklist={account.password.length > 0}
            />
          </div>
        ) : null}

        <div className="hg-auth-enter d-flex gap-2 pt-4">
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
          <SubmitButton variant="accent" loading={submitting} disabled={cooldown.active}>
            {isFinalStep
              ? submitting
                ? 'Creating your account…'
                : 'Create provider account'
              : 'Continue'}
          </SubmitButton>
        </div>
      </form>

      <div className="pt-3" style={{ color: 'var(--hg-fg-muted)' }}>
        <span>
          Already have an account? <Link to="/auth/login">Sign in</Link>
        </span>
      </div>
    </div>
  )
}
