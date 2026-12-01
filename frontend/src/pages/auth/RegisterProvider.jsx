import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { authService } from '../../services/authService'
import { retryAfterSeconds, useAttemptCooldown } from '../../features/auth/authLimits'
import {
  emptyAccountForm,
  toRegisterPayload,
  validateAccountForm,
} from '../../features/auth/accountForm'
import AccountFields from '../../features/auth/AccountFields'
import ErrorSummary from '../../components/forms/ErrorSummary'
import SubmitButton from '../../components/forms/SubmitButton'

/**
 * Provider registration (flow 1): step 1 the SAME account step, step 2 the
 * provider basics (type, display name, business name for BUSINESS, headline,
 * years of experience) with its own kente-gold accent and copy. No document
 * upload — that belongs to provider verification, and this flow ends at its
 * hand-off. The whole wizard submits once: account + provider basics ride
 * together (B-1 provider extension, api-needs).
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

export default function RegisterProvider() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [account, setAccount] = useState(emptyAccountForm())
  const [provider, setProvider] = useState(emptyProviderForm())
  const [accountErrors, setAccountErrors] = useState({})
  const [providerErrors, setProviderErrors] = useState({})
  const [summaryErrors, setSummaryErrors] = useState([])
  const [formError, setFormError] = useState(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()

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

  /**
   * One submit path routed by the current step: step 1 validates the account
   * and advances; step 2 validates the provider basics and submits.
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return
    setFormError(null)
    setEmailTaken(false)

    if (step === 1) {
      const { fieldErrors: errors, list } = validateAccountForm(account, 'reg-pro')
      setAccountErrors(errors)
      setSummaryErrors(list)
      if (list.length === 0) {
        setSummaryErrors([])
        setStep(2)
      }
      return
    }

    const { fieldErrors: providerFieldErrors, list: providerList } = validateProviderForm(
      provider,
    )
    setProviderErrors(providerFieldErrors)
    setSummaryErrors(providerList)
    if (providerList.length === 0) {
      void submitRegistration()
    }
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
        // The email collision belongs to the account step.
        setStep(1)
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
        if (Object.keys(mappedAccount).length > 0) setStep(1)
        setAccountErrors((current) => ({ ...current, ...mappedAccount }))
        setProviderErrors((current) => ({ ...current, ...mappedProvider }))
        setSummaryErrors(summary)
      } else {
        setFormError(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const disabled = submitting || cooldown.active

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

      {/* Step indicator (ui-spec §2 provider): position + both labels. */}
      <ol
        className="hg-step-indicator d-flex gap-2 list-unstyled mb-4"
        aria-label="Registration steps"
      >
        <li
          className={step === 1 ? 'hg-step hg-step-current' : 'hg-step hg-step-done'}
          aria-current={step === 1 ? 'step' : undefined}
        >
          <span className="hg-step-number hg-numeric" aria-hidden="true">
            {step === 1 ? '1' : '✓'}
          </span>
          <span>Your account</span>
        </li>
        <li className={step === 2 ? 'hg-step hg-step-current' : 'hg-step'}>
          <span className="hg-step-number hg-numeric" aria-hidden="true">
            2
          </span>
          <span>Your craft</span>
        </li>
      </ol>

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

      <form onSubmit={handleSubmit} noValidate>
        {step === 1 ? (
          <div className="hg-auth-stagger hg-step-panel" key="step-1">
            <div className="hg-auth-enter">
              <AccountFields
                form={account}
                errors={accountErrors}
                onChange={handleAccountChange}
                idPrefix="reg-pro"
                disabled={disabled}
                emailTaken={emailTaken}
                showChecklist={account.password.length > 0}
              />
            </div>
            <div className="hg-auth-enter hg-auth-submit d-flex gap-2">
              <SubmitButton
                variant="accent"
                loading={submitting}
                disabled={cooldown.active}
              >
                Continue
              </SubmitButton>
              <Link
                to="/auth/register"
                className="btn btn-outline-primary hg-submit"
                style={{ color: 'var(--hg-fg)' }}
              >
                Back
              </Link>
            </div>
          </div>
        ) : (
          <div className="hg-auth-stagger hg-step-panel" key="step-2">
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
                placeholder="e.g. Ama the Seamstress"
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
                  placeholder="e.g. Accra Woodworks Ltd"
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
                placeholder="e.g. Custom furniture, finished in 7 days"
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
                <div className="form-text">Optional — one line about what you do.</div>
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
                placeholder="e.g. 5"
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
                <div className="form-text">An honest number — customers care.</div>
              )}
            </div>

            <div className="hg-auth-enter d-flex gap-2 pt-4">
              <button
                type="button"
                className="btn btn-outline-primary hg-submit"
                style={{ color: 'var(--hg-fg)' }}
                onClick={() => setStep(1)}
                disabled={disabled}
              >
                Back
              </button>
              <SubmitButton variant="accent" loading={submitting} disabled={cooldown.active}>
                {submitting ? 'Creating your account…' : 'Create provider account'}
              </SubmitButton>
            </div>
          </div>
        )}
      </form>

      <div className="pt-3" style={{ color: 'var(--hg-fg-muted)' }}>
        <span>
          Already have an account? <Link to="/auth/login">Sign in</Link>
        </span>
      </div>
    </div>
  )
}
