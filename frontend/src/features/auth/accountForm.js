import { evaluatePassword, isPasswordAcceptable } from './passwordRules'
import { normaliseGhPhone } from './phone'

/**
 * The account step shared by customer and provider registration (flow 1:
 * provider registration = same account step + step 2). One form shape, one
 * validation copy, one payload builder — the screens differ only in heading,
 * accent and what happens after the account step.
 */

/**
 * @typedef {object} AccountForm
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} phone Local GH format as typed (`024 123 4567`).
 * @property {string} password
 * @property {string} confirmPassword
 * @property {boolean} consent
 */

/** @returns {AccountForm} */
export function emptyAccountForm() {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    consent: false,
  }
}

/**
 * @param {AccountForm} form
 * @returns {{ fieldErrors: Record<string, string>, list: { field: string, message: string, targetId: string }[] }}
 *   `fieldErrors` maps inline; `list` feeds the error summary (with the
 *   stable field ids so each entry can move focus to its input).
 */
export function validateAccountForm(form, idPrefix = 'reg') {
  const fieldErrors = {}

  if (!form.firstName.trim()) {
    fieldErrors.firstName = 'Enter your first name.'
  } else if (form.firstName.trim().length > 60) {
    fieldErrors.firstName = 'First name is up to 60 characters.'
  }
  if (!form.lastName.trim()) {
    fieldErrors.lastName = 'Enter your last name.'
  } else if (form.lastName.trim().length > 60) {
    fieldErrors.lastName = 'Last name is up to 60 characters.'
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
    fieldErrors.email = 'Enter a valid email address.'
  }
  if (normaliseGhPhone(form.phone) === null) {
    fieldErrors.phone = 'Enter a valid Ghana phone number, e.g. 024 123 4567.'
  }
  if (!form.password) {
    fieldErrors.password = 'Choose a password.'
  } else if (!isPasswordAcceptable(form.password)) {
    fieldErrors.password = 'Choose a stronger password — check the list under the field.'
  }
  if (form.confirmPassword !== form.password || !form.confirmPassword) {
    fieldErrors.confirmPassword = 'Both passwords must match.'
  }
  if (!form.consent) {
    fieldErrors.consent = 'Accept the terms to continue.'
  }

  const list = Object.entries(fieldErrors).map(([field, message]) => ({
    field,
    message,
    targetId: `${idPrefix}-${field}`,
  }))
  return { fieldErrors, list }
}

/**
 * Build the B-1 register payload: phone normalised to E.164, consent stamped
 * with the moment the user ticked acceptance.
 * @param {AccountForm} form
 * @returns {import('../../services/authService').RegisterPayload}
 */
export function toRegisterPayload(form) {
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim().toLowerCase(),
    phone: normaliseGhPhone(form.phone),
    password: form.password,
    consentAcceptedAt: new Date().toISOString(),
  }
}

/**
 * @param {string} password
 * @returns {{ id: string, label: string, met: boolean }[]}
 */
export function passwordChecklist(password) {
  return evaluatePassword(password)
}
