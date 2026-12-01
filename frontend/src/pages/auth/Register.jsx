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
 * Customer registration (flow 1, ui-spec §2: Name → contact → password +
 * checklist → consent → submit). Register NEVER logs in (grill Q5): on 201
 * the account is PENDING and the screen routes to verification, carrying the
 * email in location state — never in the URL (PII discipline, PR #3 note).
 * 409 EMAIL_TAKEN maps inline with a sign-in link; 422 maps field-by-field;
 * 429 arms the shared cooldown.
 */
export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyAccountForm())
  const [fieldErrors, setFieldErrors] = useState({})
  const [summaryErrors, setSummaryErrors] = useState([])
  const [formError, setFormError] = useState(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cooldown = useAttemptCooldown()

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
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || cooldown.active) return

    const { fieldErrors: errors, list } = validateAccountForm(form, 'reg')
    setFieldErrors(errors)
    setSummaryErrors(list)
    setEmailTaken(false)
    setFormError(null)
    if (list.length > 0) return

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
          <AccountFields
            form={form}
            errors={fieldErrors}
            onChange={handleChange}
            idPrefix="reg"
            disabled={submitting || cooldown.active}
            emailTaken={emailTaken}
            showChecklist={form.password.length > 0}
          />
        </div>

        <div className="hg-auth-enter hg-auth-submit">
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
        <span>
          Offering your craft? <Link to="/auth/register/provider">Register as a provider</Link>
        </span>
      </div>
    </div>
  )
}
