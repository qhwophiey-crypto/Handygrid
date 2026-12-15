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
 * errors split back onto the step that owns each field; 409 branches on
 * its code (PHONE_TAKEN on the phone, EMAIL_TAKEN/codeless on the email,
 * other codes as a form error). Inline errors are the only field display
 * — a failed submit focuses the first invalid field, no summary box.
 *
 * The segmented control navigates to the sibling customer route carrying
 * the typed account + provider forms in router state (never the URL), so
 * switching Provider/Customer mid-signup loses nothing typed. The wizard
 * restarts at step 1 on the other route. The AuthTabs at the card top
 * navigate to sign-in carrying the selected intent in router state, and
 * this screen preselects its segmented control from a carried intent.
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
 * The current account step's slice of the production account validation —
 * same messages and target ids, filtered to the fields this step owns.
 * @param {import('../../features/auth/accountForm').AccountForm} form
 * @param {number} step 1-based wizard step.
 */
function scopedAccountErrors(form, step) {
  const { list } = validateAccountForm(form, 'reg-pro')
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
  // Segmented intent: preselected from router state when the Sign-in tab
  // (or a sibling switch) carried one; else this route's Provider default.
  const carriedIntent = location.state?.intent
  const [intent, setIntent] = useState(() =>
    carriedIntent === 'provider' || carriedIntent === 'customer'
      ? carriedIntent
      : 'provider',
  )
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
  }, [pendingFocusId, step, accountErrors, providerErrors])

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
   * Segmented intent: choosing Customer navigates to the sibling register
   * route, carrying the typed forms in router state (never the URL).
   * @param {'customer' | 'provider'} next
   */
  function handleIntentChange(next) {
    if (next !== 'customer') {
      setIntent('provider')
      return
    }
    navigate('/auth/register', {
      state: { accountForm: account, providerForm: provider, intent: 'customer' },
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
    setPendingFocusId(null)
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
    setPhoneTaken(false)

    if (!isFinalStep) {
      if (step === CRAFT_STEP) {
        const { fieldErrors: errors, list } = validateProviderForm(provider)
        setProviderErrors(errors)
        if (list.length === 0) {
          setPendingFocusId(null)
          setStep((current) => current + 1)
        } else {
          focusFirstInvalid(list, step)
        }
        return
      }
      const scoped = scopedAccountErrors(account, step)
      setAccountErrors(scoped.fieldErrors)
      if (scoped.list.length === 0) {
        setPendingFocusId(null)
        setStep((current) => current + 1)
      } else {
        focusFirstInvalid(scoped.list, step)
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
    if (combined.length > 0) {
      const invalidStep = firstInvalidStep(combined)
      if (invalidStep) setStep(invalidStep)
      focusFirstInvalid(combined, invalidStep)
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
      } else if (error.status === 409 && error.code === 'PHONE_TAKEN') {
        // The phone collision belongs to the contact step (step 3).
        setStep(FIELD_STEP.phone)
        setPhoneTaken(true)
        setAccountErrors({ phone: 'This phone number already has an account.' })
        setPendingFocusId('reg-pro-phone')
      } else if (
        error.status === 409 &&
        (error.code === 'EMAIL_TAKEN' || !error.code || error.code === 'HTTP_409')
      ) {
        // The email collision belongs to the contact step. A codeless 409
        // keeps the legacy email behaviour (normalised errors: HTTP_409).
        setStep(FIELD_STEP.email)
        setEmailTaken(true)
        setAccountErrors({ email: 'This email already has an account.' })
        setPendingFocusId('reg-pro-email')
      } else if (error.status === 409) {
        setFormError(error.message)
      } else if (error.status === 422 && error.fieldErrors?.length > 0) {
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
        const list = []
        for (const fieldError of error.fieldErrors) {
          const isAccount = accountFields.has(fieldError.field)
          const target = isAccount ? mappedAccount : mappedProvider
          target[fieldError.field] = fieldError.message
          list.push({
            field: fieldError.field,
            message: fieldError.message,
            targetId: `${isAccount ? 'reg-pro' : 'pro'}-${fieldError.field}`,
          })
        }
        setAccountErrors((current) => ({ ...current, ...mappedAccount }))
        setProviderErrors((current) => ({ ...current, ...mappedProvider }))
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
    <div className="hg-login-card mx-auto hg-provider-accent" style={{ maxWidth: '30rem' }}>
      <AuthTabs active="create" intent={intent} disabled={disabled} />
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
        className="hg-auth-stagger"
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
              phoneTaken={phoneTaken}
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
