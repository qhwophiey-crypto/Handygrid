import { Link } from 'react-router'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import PasswordField from '../../components/forms/PasswordField'
import PasswordChecklist from '../../components/forms/PasswordChecklist'
import { passwordChecklist } from './accountForm'

/**
 * The account step's field set (shared by customer and provider
 * registration — flow 1). Controlled by the parent: one `form` object, one
 * `onChange(field, value)` updater, one `errors` map, so both screens stay in
 * lock-step and validation copy lives in `accountForm.js`.
 *
 * @param {object} props
 * @param {import('./accountForm').AccountForm} props.form
 * @param {Record<string, string>} props.errors Inline field errors.
 * @param {(field: string, value: string | boolean) => void} props.onChange
 * @param {string} [props.idPrefix='reg'] Stable field-id prefix.
 * @param {boolean} [props.disabled] Cooldown / submitting lock.
 * @param {boolean} [props.emailTaken] Adds the sign-in link under the email
 *   error (409 EMAIL_TAKEN: the recovery is a login, not a retry).
 * @param {boolean} [props.showChecklist] Live password checklist visibility
 *   (the parent shows it once typing starts).
 */
export default function AccountFields({
  form,
  errors,
  onChange,
  idPrefix = 'reg',
  disabled = false,
  emailTaken = false,
  showChecklist = false,
}) {
  return (
    <div className="hg-field-stack">
      <div className="row g-3">
        <div className="col-md-6">
          <FloatingLabelField
            id={`${idPrefix}-firstName`}
            label="First name"
            name="firstName"
            autoComplete="given-name"
            value={form.firstName}
            onChange={(event) => onChange('firstName', event.target.value)}
            error={errors.firstName}
            disabled={disabled}
            required
          />
        </div>
        <div className="col-md-6">
          <FloatingLabelField
            id={`${idPrefix}-lastName`}
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            value={form.lastName}
            onChange={(event) => onChange('lastName', event.target.value)}
            error={errors.lastName}
            disabled={disabled}
            required
          />
        </div>
      </div>

      <div className="hg-auth-section">
        <div className="hg-field-group">
          <FloatingLabelField
            id={`${idPrefix}-email`}
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(event) => onChange('email', event.target.value)}
            error={errors.email}
            disabled={disabled}
            required
          />
          {emailTaken ? (
            <div className="form-text">
              This email already has an account.{' '}
              <Link to="/auth/login">Sign in instead</Link>.
            </div>
          ) : null}
        </div>

        <FloatingLabelField
          id={`${idPrefix}-phone`}
          label="Phone number"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          hint="Use a Ghana number, e.g. 024 123 4567."
          value={form.phone}
          onChange={(event) => onChange('phone', event.target.value)}
          error={errors.phone}
          disabled={disabled}
          required
        />
      </div>

      <div className="hg-auth-section">
        <PasswordField
          id={`${idPrefix}-password`}
          label="Password"
          autoComplete="new-password"
          value={form.password}
          onChange={(event) => onChange('password', event.target.value)}
          error={errors.password}
          disabled={disabled}
        />
        {showChecklist ? (
          <PasswordChecklist rules={passwordChecklist(form.password)} />
        ) : null}

        <PasswordField
          id={`${idPrefix}-confirmPassword`}
          label="Confirm password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={(event) => onChange('confirmPassword', event.target.value)}
          error={errors.confirmPassword}
          disabled={disabled}
        />
      </div>

      <div className="form-check hg-consent">
        <input
          id={`${idPrefix}-consent`}
          name="consent"
          type="checkbox"
          className={`form-check-input${errors.consent ? ' is-invalid' : ''}`}
          checked={form.consent}
          onChange={(event) => onChange('consent', event.target.checked)}
          aria-invalid={errors.consent ? true : undefined}
          aria-describedby={errors.consent ? `${idPrefix}-consent-error` : undefined}
          disabled={disabled}
          required
        />
        <label className="form-check-label" htmlFor={`${idPrefix}-consent`}>
          I accept the <Link to="/terms">Terms of Service</Link> and the{' '}
          <Link to="/privacy">Privacy Policy</Link>.
        </label>
        {errors.consent ? (
          <div
            id={`${idPrefix}-consent-error`}
            className="hg-field-error"
            role="alert"
          >
            {errors.consent}
          </div>
        ) : null}
      </div>
    </div>
  )
}
