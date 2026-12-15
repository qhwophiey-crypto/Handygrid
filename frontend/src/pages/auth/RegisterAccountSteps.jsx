import { Link } from 'react-router'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import PasswordField from '../../components/forms/PasswordField'
import PasswordChecklist from '../../components/forms/PasswordChecklist'
import { passwordChecklist } from '../../features/auth/accountForm'

/**
 * The shared account fields (Name → Contact → Password), grouped by
 * `AccountStepFields` for the single-page customer form and for provider
 * step 1. This is AccountFields' exact field set, ids, names, autocomplete
 * and copy — the production validation messages from accountForm.js and the
 * payload keys are unchanged; only the grouping changed (customer: one
 * page; provider: step 1 of 2). The consent checkbox lives with the
 * password fields, as in production.
 *
 * @param {object} props
 * @param {import('../../features/auth/accountForm').AccountForm} props.form
 * @param {Record<string, string>} props.errors Inline field errors.
 * @param {(field: string, value: string | boolean) => void} props.onChange
 * @param {string} props.idPrefix Stable field-id prefix ('reg' | 'reg-pro').
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.emailTaken] Sign-in recovery under the email error.
 * @param {boolean} [props.phoneTaken] Sign-in recovery under the phone error.
 * @param {boolean} [props.showChecklist] Live password checklist visibility.
 */

/** First / last name (split per production AccountFields). */
export function NameFields({ form, errors, onChange, idPrefix, disabled = false }) {
  return (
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
  )
}

/** Email + phone. */
export function ContactFields({
  form,
  errors,
  onChange,
  idPrefix,
  disabled = false,
  emailTaken = false,
  phoneTaken = false,
}) {
  return (
    <div className="hg-field-stack">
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

      <div className="hg-field-group">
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
        {phoneTaken ? (
          <div className="form-text">
            This phone number already has an account.{' '}
            <Link to="/auth/login">Sign in instead</Link>.
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Password (+ confirm, rules checklist) and the consent.</ */
export function PasswordStepFields({
  form,
  errors,
  onChange,
  idPrefix,
  disabled = false,
  showChecklist = false,
}) {
  return (
    <div className="hg-field-stack">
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

/**
 * The full account field set (name + contact + password/consent) in one
 * flow — the single-page customer form and provider step 1. Reuses the
 * subcomponents above unchanged; `showChecklist` defaults to showing the
 * live password rules once a password has been typed.
 *
 * @param {object} props Same props as the subcomponents combined.
 * @param {import('../../features/auth/accountForm').AccountForm} props.form
 * @param {Record<string, string>} props.errors Inline field errors.
 * @param {(field: string, value: string | boolean) => void} props.onChange
 * @param {string} props.idPrefix Stable field-id prefix ('reg' | 'reg-pro').
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.emailTaken] Sign-in recovery under the email error.
 * @param {boolean} [props.phoneTaken] Sign-in recovery under the phone error.
 * @param {boolean} [props.showChecklist] Live password checklist visibility.
 */
export function AccountStepFields({
  form,
  errors,
  onChange,
  idPrefix,
  disabled = false,
  emailTaken = false,
  phoneTaken = false,
  showChecklist,
}) {
  return (
    <div className="hg-field-stack">
      <NameFields
        form={form}
        errors={errors}
        onChange={onChange}
        idPrefix={idPrefix}
        disabled={disabled}
      />
      <ContactFields
        form={form}
        errors={errors}
        onChange={onChange}
        idPrefix={idPrefix}
        disabled={disabled}
        emailTaken={emailTaken}
        phoneTaken={phoneTaken}
      />
      <PasswordStepFields
        form={form}
        errors={errors}
        onChange={onChange}
        idPrefix={idPrefix}
        disabled={disabled}
        showChecklist={showChecklist ?? form.password.length > 0}
      />
    </div>
  )
}
